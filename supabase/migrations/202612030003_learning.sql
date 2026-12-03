create type public.access_source as enum ('free_enrollment', 'admin', 'purchase', 'subscription');

create table public.favorites (
  user_id uuid not null references auth.users on delete cascade,
  course_id text not null references public.courses on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id, course_id)
);
create table public.enrollments (
  user_id uuid not null references auth.users on delete cascade,
  course_id text not null references public.courses,
  enrolled_at timestamptz not null default now(),
  primary key(user_id, course_id)
);
create table public.course_entitlements (
  user_id uuid not null references auth.users on delete cascade,
  course_id text not null references public.courses,
  source public.access_source not null,
  source_reference text not null check (char_length(source_reference) between 1 and 200),
  granted_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  check (expires_at is null or expires_at > granted_at),
  primary key(user_id, course_id, source, source_reference)
);
create index entitlements_course_idx on public.course_entitlements(course_id);
create table public.learning_progress (
  user_id uuid not null references auth.users on delete cascade,
  course_id text not null,
  version text not null,
  module_position integer not null,
  lesson_position integer not null,
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key(user_id, course_id, version, module_position, lesson_position),
  foreign key (user_id, course_id) references public.enrollments on delete cascade,
  foreign key (course_id, version, module_position, lesson_position) references public.lessons
);
create table public.materials (
  id uuid primary key default gen_random_uuid(),
  course_id text not null,
  version text not null,
  module_position integer not null,
  lesson_position integer not null,
  kind text not null check (kind in ('pdf','exercise','audio','video','attachment')),
  object_key text not null unique check (object_key <> '' and object_key !~ '(^/|(^|/)\.\.?(/|$))'),
  published boolean not null default false,
  foreign key (course_id, version, module_position, lesson_position) references public.lessons
);

do $$
declare item text;
begin
  foreach item in array array['favorites','enrollments','course_entitlements','learning_progress','materials']
  loop
    execute format('alter table public.%I enable row level security', item);
    execute format('revoke all on public.%I from anon, authenticated, public', item);
  end loop;
end
$$;
grant select on public.favorites, public.enrollments, public.course_entitlements, public.learning_progress to authenticated;
create policy own_favorites on public.favorites for select to authenticated using (user_id = (select auth.uid()));
create policy own_enrollments on public.enrollments for select to authenticated using (user_id = (select auth.uid()));
create policy own_entitlements on public.course_entitlements for select to authenticated using (user_id = (select auth.uid()));
create policy own_progress on public.learning_progress for select to authenticated using (user_id = (select auth.uid()));

create function app_private.can_read_course(target text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.courses c join public.categories cat on cat.id = c.category_id and cat.visible
    where c.id = target and c.status = 'published' and (
      c.access = 'public_sample' or (
        exists (select 1 from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null)
        and (c.access = 'account_free' or exists (
          select 1 from public.course_entitlements a
          where a.user_id = auth.uid() and a.course_id = c.id and a.revoked_at is null
            and (a.expires_at is null or a.expires_at > statement_timestamp())
        ))
      )
    )
  )
$$;

create function app_private.grant_course_access(
  target_user uuid, target_course text, grant_source public.access_source, grant_reference text,
  until_at timestamptz default null
) returns boolean
language plpgsql set search_path = ''
as $$
begin
  if not exists (select 1 from auth.users u where u.id = target_user and u.email_confirmed_at is not null)
    or not exists (select 1 from public.courses c where c.id = target_course and c.status = 'published') then
    raise exception 'account_or_course_unavailable';
  end if;
  insert into public.course_entitlements(user_id, course_id, source, source_reference, expires_at)
    values (target_user, target_course, grant_source, grant_reference, until_at) on conflict do nothing;
  if not found then return false; end if;
  insert into public.enrollments(user_id, course_id) values(target_user, target_course) on conflict do nothing;
  return true;
end
$$;

create function public.admin_grant_access(target_user uuid, target_course text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not app_private.has_role(array['admin','superadmin']::public.account_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if app_private.grant_course_access(target_user, target_course, 'admin', 'manual') then
    insert into public.admin_audit(actor_id, subject_id, action, detail)
      values(auth.uid(), target_user, 'course_access_granted', jsonb_build_object('course_id', target_course));
  end if;
end
$$;

create function public.get_favorite_slugs() returns text[]
language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(c.slug order by f.created_at, c.slug), '{}'::text[])
  from public.favorites f join public.courses c on c.id = f.course_id
  join public.categories cat on cat.id = c.category_id and cat.visible
  where f.user_id = auth.uid() and c.status in ('coming_soon','published')
$$;

create function public.set_favorite_course(course_slug text, wanted boolean) returns text[]
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or wanted is null then raise exception 'forbidden' using errcode = '42501'; end if;
  if wanted then
    insert into public.favorites(user_id, course_id)
      select auth.uid(), c.id from public.courses c join public.categories cat on cat.id = c.category_id and cat.visible
      where c.slug = course_slug and c.status in ('coming_soon','published')
      on conflict do nothing;
  else
    delete from public.favorites f using public.courses c
      where f.user_id = auth.uid() and f.course_id = c.id and c.slug = course_slug;
  end if;
  return public.get_favorite_slugs();
end
$$;

create function public.merge_favorite_courses(slugs text[]) returns text[]
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or coalesce(cardinality(slugs), 0) > 250 then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.favorites(user_id, course_id)
    select auth.uid(), c.id from public.courses c join public.categories cat on cat.id = c.category_id and cat.visible
    where c.slug = any(slugs) and c.status in ('coming_soon','published')
    on conflict do nothing;
  return public.get_favorite_slugs();
end
$$;

create function public.get_material_key(material_id uuid) returns text
language sql stable security definer set search_path = ''
as $$
  select m.object_key from public.materials m join public.courses c on (c.id, c.current_version) = (m.course_id, m.version)
  where auth.uid() is not null and m.id = material_id and m.published and app_private.can_read_course(c.id)
$$;
create function public.can_read_material_object(object_name text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.materials m join public.courses c on (c.id, c.current_version) = (m.course_id, m.version)
    where auth.uid() is not null and m.object_key = object_name and m.published and app_private.can_read_course(c.id)
  )
$$;
insert into storage.buckets(id, name, public) values
  ('kursavio-private-materials','kursavio-private-materials',false),
  ('kursavio-private-certificates','kursavio-private-certificates',false);
create policy entitled_material on storage.objects for select to authenticated
  using (bucket_id = 'kursavio-private-materials' and public.can_read_material_object(name));

create function public.export_account() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'email', u.email,
    'profile', (select to_jsonb(p) from public.profiles p where p.user_id = u.id),
    'role', (select r.role from public.user_roles r where r.user_id = u.id),
    'consents', coalesce((select jsonb_agg(to_jsonb(c) order by c.id) from public.consents c where c.user_id = u.id), '[]'::jsonb),
    'favorites', public.get_favorite_slugs(),
    'enrollments', coalesce((select jsonb_agg(to_jsonb(e)) from public.enrollments e where e.user_id = u.id), '[]'::jsonb),
    'entitlements', coalesce((select jsonb_agg(to_jsonb(a)) from public.course_entitlements a where a.user_id = u.id), '[]'::jsonb),
    'progress', coalesce((select jsonb_agg(to_jsonb(p)) from public.learning_progress p where p.user_id = u.id), '[]'::jsonb),
    'deletion_requests', coalesce((select jsonb_agg(to_jsonb(d)) from public.account_deletion_requests d where d.user_id = u.id), '[]'::jsonb)
  ) from auth.users u where u.id = auth.uid()
$$;

revoke all on function app_private.can_read_course(text), app_private.grant_course_access(uuid,text,public.access_source,text,timestamptz) from public, anon, authenticated;
revoke all on function public.admin_grant_access(uuid,text), public.get_favorite_slugs(), public.set_favorite_course(text,boolean),
  public.merge_favorite_courses(text[]), public.get_material_key(uuid), public.can_read_material_object(text), public.export_account()
  from public, anon, authenticated;
grant execute on function public.admin_grant_access(uuid,text), public.get_favorite_slugs(), public.set_favorite_course(text,boolean),
  public.merge_favorite_courses(text[]), public.get_material_key(uuid), public.can_read_material_object(text), public.export_account()
  to authenticated;

create function public.get_entitled_lesson(course_slug text) returns text
language sql stable security definer set search_path = ''
as $$
  select b.markdown
  from public.courses c
  join public.lesson_bodies b on (b.course_id, b.version) = (c.id, c.current_version)
  where auth.uid() is not null and c.slug = course_slug and c.access <> 'public_sample'
    and app_private.can_read_course(c.id)
  order by b.module_position, b.position limit 1
$$;
revoke all on function public.get_entitled_lesson(text) from public, anon, authenticated;
grant execute on function public.get_entitled_lesson(text) to authenticated;
