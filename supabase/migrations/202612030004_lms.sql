alter table public.course_versions add column lms_enabled boolean not null default false;
alter table public.lessons
  add column lms_slug text check (lms_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(lms_slug) <= 100),
  add column lms_published boolean not null default false,
  add column required boolean not null default true,
  add column minutes smallint not null default 5 check (minutes between 1 and 600),
  add column format text not null default 'reading' check (format in ('reading','practice','audio','video')),
  add constraint lms_slug_required check (not lms_published or lms_slug is not null);
create unique index lessons_lms_slug on public.lessons(course_id, version, lms_slug) where lms_slug is not null;
alter table public.lesson_bodies add column lms_content jsonb check (
  lms_content is null or (jsonb_typeof(lms_content) = 'object'
    and lms_content->'version' = '1'::jsonb
    and jsonb_typeof(lms_content->'blocks') = 'array'
    and jsonb_array_length(lms_content->'blocks') between 1 and 120
    and octet_length(lms_content::text) <= 300000)
);
alter table public.learning_progress
  add column started_at timestamptz not null default now(),
  add column opened_at timestamptz;
update public.learning_progress set started_at = updated_at, opened_at = updated_at;
create index lms_last_opened on public.learning_progress(user_id, course_id, version, opened_at desc nulls last);

alter table public.materials
  add column display_name text check (length(display_name) between 1 and 180),
  add column description text check (length(description) <= 2000),
  add column file_version text check (file_version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  add column content_type text,
  add column byte_size bigint check (byte_size between 1 and 52428800),
  add constraint lms_material_metadata check (
    (content_type is null and byte_size is null and display_name is null and file_version is null) or
    (content_type is not null and byte_size is not null and display_name is not null and file_version is not null and substring(object_key from '\.([^.]+)$') is not null and
      (content_type, lower(substring(object_key from '\.([^.]+)$'))) in (
      ('application/pdf','pdf'), ('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','xlsx'),
      ('application/vnd.openxmlformats-officedocument.wordprocessingml.document','docx'),
      ('application/vnd.openxmlformats-officedocument.presentationml.presentation','pptx'),
      ('text/csv','csv'), ('text/plain','txt'), ('application/zip','zip'),
      ('image/png','png'), ('image/jpeg','jpg'), ('image/jpeg','jpeg'), ('image/webp','webp'),
      ('audio/mpeg','mp3'), ('video/mp4','mp4')))
  );
create index lms_material_lesson on public.materials(course_id, version, module_position, lesson_position) where published;

-- A version's lesson slug belongs to exactly one recorded slot. Published slots may
-- gain corrections, but moving or reusing one requires a new course version.
create function app_private.preserve_lms_slot() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.lms_slug is not null and
    (new.course_id, new.version, new.module_position, new.position, new.lms_slug) is distinct from
    (old.course_id, old.version, old.module_position, old.position, old.lms_slug)
  then raise exception 'create_new_course_version' using errcode = '23514'; end if;
  return new;
end
$$;
revoke all on function app_private.preserve_lms_slot() from public, anon, authenticated;
create trigger preserve_lms_slot before update on public.lessons
for each row execute function app_private.preserve_lms_slot();

create table public.lms_notes (
  user_id uuid not null references auth.users on delete cascade,
  course_id text not null, version text not null, module_position integer not null, lesson_position integer not null,
  body text not null check (length(body) <= 12000),
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  primary key(user_id, course_id, version, module_position, lesson_position),
  foreign key(course_id, version, module_position, lesson_position) references public.lessons
);
create table public.lms_bookmarks (
  user_id uuid not null references auth.users on delete cascade,
  course_id text not null, version text not null, module_position integer not null, lesson_position integer not null,
  created_at timestamptz not null default now(),
  primary key(user_id, course_id, version, module_position, lesson_position),
  foreign key(course_id, version, module_position, lesson_position) references public.lessons
);
create table public.lms_feedback (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  course_id text not null, version text not null, module_position integer not null, lesson_position integer not null,
  body text not null check (length(body) between 10 and 2000),
  created_at timestamptz not null default now(),
  foreign key(course_id, version, module_position, lesson_position) references public.lessons
);
create index lms_feedback_user on public.lms_feedback(user_id, created_at desc);
alter table public.lms_notes enable row level security;
alter table public.lms_bookmarks enable row level security;
alter table public.lms_feedback enable row level security;
revoke all on public.lms_notes, public.lms_bookmarks, public.lms_feedback from public, anon, authenticated;
grant select on public.lms_notes, public.lms_bookmarks, public.lms_feedback to authenticated;
create policy read_lms_notes on public.lms_notes for select to authenticated using (user_id = (select auth.uid()));
create policy read_lms_bookmarks on public.lms_bookmarks for select to authenticated using (user_id = (select auth.uid()));
create policy read_lms_feedback on public.lms_feedback for select to authenticated using (user_id = (select auth.uid()));

create function app_private.lms_can_open(target text) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and app_private.can_read_course(target) and exists (
    select 1 from public.courses c
    join public.course_versions v on (v.course_id, v.version) = (c.id, c.current_version)
    where c.id = target and v.lms_enabled and c.access <> 'public_sample'
      and (c.access <> 'account_free' or exists (
        select 1 from public.course_entitlements e where e.user_id = auth.uid() and e.course_id = target
          and e.revoked_at is null and (e.expires_at is null or e.expires_at > statement_timestamp())
      ))
  )
$$;

create function app_private.lms_open_lesson(target text, edition text, section integer, item integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select app_private.lms_can_open(target) and exists (
    select 1 from public.courses c
    join public.lessons l on (l.course_id, l.version) = (c.id, c.current_version)
    join public.lesson_bodies b on (b.course_id,b.version,b.module_position,b.position)=(l.course_id,l.version,l.module_position,l.position)
    where (c.id, c.current_version, l.module_position, l.position) = (target, edition, section, item)
      and l.lms_published and (b.lms_content is not null or length(b.markdown) > 0)
  )
$$;

create function public.lms_enroll_free(course_slug text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare target text;
begin
  select c.id into target from public.courses c
    join public.course_versions v on (v.course_id,v.version) = (c.id,c.current_version)
    where c.slug = course_slug and c.access = 'account_free' and v.lms_enabled
      and app_private.can_read_course(c.id) and auth.uid() is not null
      and exists (select 1 from public.lessons l join public.lesson_bodies b on (b.course_id,b.version,b.module_position,b.position)=(l.course_id,l.version,l.module_position,l.position)
        where (l.course_id,l.version) = (c.id,c.current_version) and l.lms_published
          and (b.lms_content is not null or length(b.markdown) > 0));
  if target is null then raise exception 'course_unavailable' using errcode = '42501'; end if;
  perform app_private.grant_course_access(auth.uid(), target, 'free_enrollment', 'self');
  return app_private.lms_can_open(target);
end
$$;

create function app_private.lms_card(c public.courses, v public.course_versions)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', c.id, 'slug', c.slug, 'title', v.title, 'summary', v.catalog_fields->'summary',
    'cover', v.catalog_fields->'cover'->>'asset', 'category', c.category_id,
    'access', c.access, 'version', v.version, 'allowed', app_private.lms_can_open(c.id),
    'enrolled', exists(select 1 from public.enrollments e where e.user_id=auth.uid() and e.course_id=c.id),
    'started', stats.started, 'completed', stats.completed, 'total', stats.total,
    'activity', stats.activity, 'last', last_lesson.lms_slug, 'next', next_lesson.lms_slug)
  from lateral (
    select count(*) filter (where l.required) total,
      count(p.completed_at) filter(where l.required) completed, min(p.started_at) started, max(p.updated_at) activity
    from public.lessons l
    join public.lesson_bodies b on (b.course_id,b.version,b.module_position,b.position)=(l.course_id,l.version,l.module_position,l.position)
    left join public.learning_progress p on
      (p.course_id,p.version,p.module_position,p.lesson_position,p.user_id) =
      (l.course_id,l.version,l.module_position,l.position,auth.uid())
    where (l.course_id,l.version) = (c.id,v.version) and l.lms_published
      and (b.lms_content is not null or length(b.markdown) > 0)
  ) stats
  left join lateral (
    select l.lms_slug from public.learning_progress p join public.lessons l on
      (p.course_id,p.version,p.module_position,p.lesson_position) = (l.course_id,l.version,l.module_position,l.position)
    join public.lesson_bodies b on (b.course_id,b.version,b.module_position,b.position)=(l.course_id,l.version,l.module_position,l.position)
    where (p.user_id,p.course_id,p.version) = (auth.uid(),c.id,v.version) and l.lms_published
      and (b.lms_content is not null or length(b.markdown) > 0) and p.opened_at is not null
    order by p.opened_at desc, l.module_position, l.position limit 1
  ) last_lesson on true
  left join lateral (
    select l.lms_slug from public.lessons l join public.lesson_bodies b on (b.course_id,b.version,b.module_position,b.position)=(l.course_id,l.version,l.module_position,l.position)
    left join public.learning_progress p on
      (p.user_id,p.course_id,p.version,p.module_position,p.lesson_position) =
      (auth.uid(),l.course_id,l.version,l.module_position,l.position)
    where (l.course_id,l.version) = (c.id,v.version) and l.lms_published
      and (b.lms_content is not null or length(b.markdown) > 0)
    order by (l.required and p.completed_at is null) desc, l.module_position, l.position limit 1
  ) next_lesson on true
$$;

create function public.lms_library() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(app_private.lms_card(c,v) order by c.position), '[]'::jsonb)
  from public.courses c join public.course_versions v on (v.course_id,v.version) = (c.id,c.current_version)
  where v.lms_enabled and auth.uid() is not null and (
    exists(select 1 from public.enrollments e where e.user_id=auth.uid() and e.course_id=c.id)
    or (c.access='account_free' and app_private.can_read_course(c.id))
  )
$$;

create function public.lms_outline(course_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select app_private.lms_card(c,v) || jsonb_build_object('modules', case when app_private.lms_can_open(c.id) then (
    select coalesce(jsonb_agg(jsonb_build_object('number',m.position,'title',m.outline_title,'lessons',(
      select coalesce(jsonb_agg(jsonb_build_object(
        'slug',l.lms_slug,'number',l.position,'title',case when l.lms_published then l.outline_title else 'Lekcja niedostępna' end,'minutes',l.minutes,'format',l.format,
        'available',l.lms_published and coalesce(b.lms_content is not null or length(b.markdown)>0,false),
        'required',l.required,'completed',p.completed_at is not null) order by l.position),'[]'::jsonb)
      from public.lessons l left join public.lesson_bodies b on (b.course_id,b.version,b.module_position,b.position)=(l.course_id,l.version,l.module_position,l.position)
      left join public.learning_progress p on
        (p.user_id,p.course_id,p.version,p.module_position,p.lesson_position) =
        (auth.uid(),l.course_id,l.version,l.module_position,l.position)
      where (l.course_id,l.version,l.module_position) = (m.course_id,m.version,m.position) and l.lms_slug is not null
    )) order by m.position),'[]'::jsonb)
    from public.modules m where (m.course_id,m.version) = (c.id,v.version)
  ) else '[]'::jsonb end)
  from public.courses c join public.course_versions v on (v.course_id,v.version) = (c.id,c.current_version)
  join public.categories cat on cat.id=c.category_id and cat.visible
  where c.slug=course_slug and c.status='published' and v.lms_enabled and c.access <> 'public_sample'
    and auth.uid() is not null and (app_private.lms_can_open(c.id) or c.access='account_free'
      or exists(select 1 from public.enrollments e where e.user_id=auth.uid() and e.course_id=c.id)
      or exists(select 1 from public.products p where p.course_id=c.id))
$$;

create function public.lms_lesson(target text, edition text, section integer, item integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('body',b.lms_content,'markdown',b.markdown,
    'note',coalesce(n.body,''),'revision',coalesce(n.revision,0),'bookmark', k.user_id is not null,
    'materials', coalesce((
      select jsonb_agg(jsonb_build_object('id',m.id,'name',m.display_name,'mime',m.content_type,
        'bytes',m.byte_size,'description',m.description,'version',m.file_version) order by m.display_name)
      from public.materials m where (m.course_id,m.version,m.module_position,m.lesson_position) = (target,edition,section,item)
        and m.published and m.content_type is not null
    ),'[]'::jsonb))
  from public.lesson_bodies b
  left join public.lms_notes n on (n.user_id,n.course_id,n.version,n.module_position,n.lesson_position) =
    (auth.uid(),b.course_id,b.version,b.module_position,b.position)
  left join public.lms_bookmarks k on (k.user_id,k.course_id,k.version,k.module_position,k.lesson_position) =
    (auth.uid(),b.course_id,b.version,b.module_position,b.position)
  where (b.course_id,b.version,b.module_position,b.position) = (target,edition,section,item)
    and app_private.lms_open_lesson(target,edition,section,item)
$$;

create function public.lms_progress(target text, edition text, section integer, item integer, event text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not app_private.lms_open_lesson(target,edition,section,item)
    or event is null or event not in ('open','complete','undo')
  then raise exception 'lesson_unavailable' using errcode='42501'; end if;
  insert into public.enrollments(user_id,course_id) values(auth.uid(),target) on conflict do nothing;
  if event='open' then
    insert into public.learning_progress(user_id,course_id,version,module_position,lesson_position,opened_at)
      values(auth.uid(),target,edition,section,item,statement_timestamp())
      on conflict (user_id,course_id,version,module_position,lesson_position)
      do update set opened_at=greatest(public.learning_progress.opened_at,excluded.opened_at),
        updated_at=greatest(public.learning_progress.updated_at,excluded.updated_at);
  elsif event='complete' then
    insert into public.learning_progress(user_id,course_id,version,module_position,lesson_position,completed_at)
      values(auth.uid(),target,edition,section,item,statement_timestamp())
      on conflict (user_id,course_id,version,module_position,lesson_position)
      do update set completed_at=excluded.completed_at, updated_at=greatest(public.learning_progress.updated_at,excluded.updated_at)
      where public.learning_progress.completed_at is null;
  else
    update public.learning_progress p set completed_at=null,updated_at=greatest(p.updated_at,statement_timestamp())
      where (p.user_id,p.course_id,p.version,p.module_position,p.lesson_position)=(auth.uid(),target,edition,section,item)
        and p.completed_at is not null;
  end if;
  return true;
end
$$;

create function public.lms_save_note(target text, edition text, section integer, item integer, note_body text, expected integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare present public.lms_notes;
begin
  if auth.uid() is null or note_body is null or length(note_body)>12000 or expected is null or expected<0
    or (note_body <> '' and not app_private.lms_open_lesson(target,edition,section,item))
  then raise exception 'note_unavailable' using errcode='42501'; end if;
  -- Empty content is a tombstone so a delayed write with an older revision cannot recreate it.
  if expected=0 and note_body<>'' then
    insert into public.lms_notes(user_id,course_id,version,module_position,lesson_position,body)
      values(auth.uid(),target,edition,section,item,note_body) on conflict do nothing returning * into present;
  elsif expected>0 then
    update public.lms_notes n set body=note_body, revision=n.revision+1, updated_at=statement_timestamp()
      where (n.user_id,n.course_id,n.version,n.module_position,n.lesson_position,n.revision) =
        (auth.uid(),target,edition,section,item,expected) and n.body is distinct from note_body
      returning * into present;
  end if;
  if present.revision is not null then
    return jsonb_build_object('status','saved','revision',present.revision,'body',present.body);
  end if;
  select n.* into present from public.lms_notes n where
    (n.user_id,n.course_id,n.version,n.module_position,n.lesson_position)=(auth.uid(),target,edition,section,item);
  return jsonb_build_object('status',case when coalesce(present.body,'')=note_body then 'saved' else 'conflict' end,
    'revision',coalesce(present.revision,0),'body',coalesce(present.body,''));
end
$$;

create function public.lms_bookmark(target text, edition text, section integer, item integer, wanted boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or wanted is null or (wanted and not app_private.lms_open_lesson(target,edition,section,item))
  then raise exception 'bookmark_unavailable' using errcode='42501'; end if;
  if wanted then
    insert into public.lms_bookmarks(user_id,course_id,version,module_position,lesson_position)
      values(auth.uid(),target,edition,section,item) on conflict do nothing;
  else
    delete from public.lms_bookmarks k
      where (k.user_id,k.course_id,k.version,k.module_position,k.lesson_position)=(auth.uid(),target,edition,section,item);
  end if;
  return wanted;
end
$$;

create function public.lms_report(target text, edition text, section integer, item integer, report_body text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not app_private.lms_open_lesson(target,edition,section,item) or report_body is null
    or length(trim(report_body)) not between 10 and 2000 then raise exception 'report_unavailable' using errcode='42501'; end if;
  perform 1 from public.profiles p where p.user_id=auth.uid() for update;
  if (select count(*) from public.lms_feedback f where f.user_id=auth.uid()
    and f.created_at > statement_timestamp()-interval '1 hour')>=5 then
    raise exception 'report_limit' using errcode='42501';
  end if;
  insert into public.lms_feedback(user_id,course_id,version,module_position,lesson_position,body)
    values(auth.uid(),target,edition,section,item,trim(report_body));
  return true;
end
$$;

create function public.lms_personal() returns jsonb
language sql stable security definer set search_path = '' as $$
  with saved as (
    select n.user_id,n.course_id,n.version,n.module_position,n.lesson_position,n.body,n.revision,n.updated_at,'note' kind
    from public.lms_notes n where n.user_id=auth.uid() and n.body<>''
    union all
    select k.user_id,k.course_id,k.version,k.module_position,k.lesson_position,null,null,k.created_at,'bookmark' kind
    from public.lms_bookmarks k where k.user_id=auth.uid()
  )
  select coalesce(jsonb_agg(jsonb_build_object('course',c.slug,'courseTitle',v.title,'version',s.version,
    'lesson',l.lms_slug,'title',l.outline_title,'kind',s.kind,'body',s.body,'revision',s.revision,'updated',s.updated_at,
    'key',jsonb_build_object('target',s.course_id,'edition',s.version,'section',s.module_position,'item',s.lesson_position),
    'available',app_private.lms_open_lesson(s.course_id,s.version,s.module_position,s.lesson_position))
    order by s.updated_at desc),'[]'::jsonb)
  from saved s join public.courses c on c.id=s.course_id
  join public.course_versions v on (v.course_id,v.version)=(s.course_id,s.version)
  join public.lessons l on (l.course_id,l.version,l.module_position,l.position)=
    (s.course_id,s.version,s.module_position,s.lesson_position)
$$;

-- Preserve the prior API shape and restrict its access to legacy courses.
create or replace function public.get_entitled_lesson(course_slug text) returns text
language sql stable security definer set search_path = '' as $$
  select b.markdown from public.courses c
  join public.course_versions v on (v.course_id,v.version)=(c.id,c.current_version) and not v.lms_enabled
  join public.lesson_bodies b on (b.course_id,b.version)=(c.id,c.current_version)
  where auth.uid() is not null and c.slug=course_slug and c.access<>'public_sample' and app_private.can_read_course(c.id)
  order by b.module_position,b.position limit 1
$$;

create function app_private.lms_material_allowed(m public.materials) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and m.published and exists (
    select 1 from public.courses c join public.course_versions v on (v.course_id,v.version)=(c.id,c.current_version)
    where (c.id,c.current_version)=(m.course_id,m.version)
      and (case when v.lms_enabled then m.content_type is not null
        and app_private.lms_open_lesson(m.course_id,m.version,m.module_position,m.lesson_position)
        else app_private.can_read_course(m.course_id) end)
  )
$$;
create function public.lms_material_info(material_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('key',m.object_key,'mime',m.content_type,'bytes',m.byte_size,'name',m.display_name)
  from public.materials m where m.id=material_id and app_private.lms_material_allowed(m)
$$;
create or replace function public.get_material_key(material_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.object_key from public.materials m where m.id=material_id and app_private.lms_material_allowed(m)
$$;
create or replace function public.can_read_material_object(object_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.materials m where m.object_key=object_name and app_private.lms_material_allowed(m))
$$;

-- Retain the previous account export and extend its existing RPC.
alter function public.export_account() set schema app_private;
revoke all on function app_private.export_account() from public, anon, authenticated;
create function public.export_account() returns jsonb
language sql stable security definer set search_path = '' as $$
  select app_private.export_account() || jsonb_build_object('learningPersonal',public.lms_personal(),
    'learningFeedback',coalesce((select jsonb_agg(to_jsonb(f)) from public.lms_feedback f where f.user_id=auth.uid()),'[]'::jsonb))
$$;

revoke all on function app_private.lms_can_open(text),app_private.lms_open_lesson(text,text,integer,integer),
  app_private.lms_card(public.courses,public.course_versions),app_private.lms_material_allowed(public.materials)
  from public,anon,authenticated;
revoke all on function public.lms_enroll_free(text),public.lms_library(),public.lms_outline(text),
  public.lms_lesson(text,text,integer,integer),public.lms_progress(text,text,integer,integer,text),
  public.lms_save_note(text,text,integer,integer,text,integer),public.lms_bookmark(text,text,integer,integer,boolean),
  public.lms_report(text,text,integer,integer,text),public.lms_personal(),public.lms_material_info(uuid),public.export_account()
  from public,anon,authenticated;
grant execute on function public.lms_enroll_free(text),public.lms_library(),public.lms_outline(text),
  public.lms_lesson(text,text,integer,integer),public.lms_progress(text,text,integer,integer,text),
  public.lms_save_note(text,text,integer,integer,text,integer),public.lms_bookmark(text,text,integer,integer,boolean),
  public.lms_report(text,text,integer,integer,text),public.lms_personal(),public.lms_material_info(uuid),public.export_account()
  to authenticated;
