alter table public.courses add column archived_at timestamptz;
alter table public.categories add column admin_revision integer not null default 1, add column image text, add column seo jsonb not null default '{}';
alter table public.offers add column admin_revision integer not null default 1, add column description text not null default '', add column image text, add column seo jsonb not null default '{}';

create table app_private.course_editorial (
  course_id text not null,
  version text not null,
  workflow text not null default 'preparing' check(workflow in ('preparing','review','changes','approved')),
  revision integer not null default 1 check(revision>0),
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users on delete set null,
  review jsonb not null default '{}',
  reviewer uuid references auth.users on delete set null,
  reviewed_at timestamptz,
  primary key(course_id,version),
  foreign key(course_id,version) references public.course_versions
);
create table app_private.account_suspensions (
  user_id uuid primary key references auth.users on delete cascade,
  suspended_at timestamptz not null default now(),
  actor_id uuid references auth.users on delete set null
);
create table app_private.admin_expert_reviewers (
  user_id uuid primary key references auth.users on delete cascade,
  appointed_by uuid references auth.users on delete set null,
  appointed_at timestamptz not null default now()
);
alter table app_private.admin_expert_reviewers enable row level security;
revoke all on app_private.admin_expert_reviewers from public,anon,authenticated;

create table app_private.admin_settings (
  key text primary key,
  value jsonb not null check(jsonb_typeof(value)='object' and octet_length(value::text)<20000),
  revision integer not null default 1
);
create index admin_audit_page on public.admin_audit(created_at desc,id desc);
create index admin_audit_action_page on public.admin_audit(action,created_at desc);
create index admin_audit_subject_page on public.admin_audit(subject_id,created_at desc) where subject_id is not null;
create index stage5_registration_time on public.profiles(created_at);
create index stage5_learning_time on public.learning_progress(updated_at);
create index stage5_attempt_time on app_private.exam_attempts(started_at);
create index stage5_certificate_time on app_private.certificates(issued_at);
create index stage5_enrollment_time on public.enrollments(enrolled_at);
alter table app_private.course_editorial enable row level security;
alter table app_private.account_suspensions enable row level security;
alter table app_private.admin_settings enable row level security;
revoke all on app_private.course_editorial, app_private.account_suspensions, app_private.admin_settings from public, anon, authenticated;

create or replace function app_private.has_role(required public.account_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles r join auth.users u on u.id = r.user_id
    where r.user_id = auth.uid() and u.email_confirmed_at is not null and r.role = any(required)
    and not exists(select 1 from app_private.account_suspensions s where s.user_id=u.id)
  )
$$;

create function app_private.admin_can(permission text) returns boolean
language sql stable set search_path = '' as $$
  select case
    when permission in ('desk') then app_private.has_role('{editor,support,admin,superadmin}')
    when permission in ('academy','author','media','questions','website') then app_private.has_role('{editor,admin,superadmin}')
    when permission in ('support','customers') then app_private.has_role('{support,admin,superadmin}')
    when permission in ('publish','pricing','access','certificates','audit') then app_private.has_role('{admin,superadmin}')
    when permission in ('owner') then app_private.has_role('{superadmin}')
    else false
  end
$$;

create function app_private.admin_need(permission text, strong boolean default false) returns void
language plpgsql stable set search_path = '' as $$
begin
  if not app_private.admin_can(permission) then raise exception 'admin_forbidden' using errcode='42501'; end if;
  if strong and coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'aal','') <> 'aal2'
    then raise exception 'admin_mfa_required' using errcode='42501'; end if;
end
$$;

create function app_private.admin_audit_event(operation text, object_key text, data jsonb default '{}', subject uuid default null)
returns void language sql set search_path = '' as $$
  insert into public.admin_audit(actor_id,subject_id,action,detail)
  values(auth.uid(),subject,operation,jsonb_build_object('object',object_key)||data)
$$;

create function app_private.admin_page(rows jsonb, total bigint, page integer, size integer) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('rows',coalesce(rows,'[]'),'total',total,'page',page,'size',size)
$$;

create function app_private.safe_public_image(value text) returns boolean
language sql immutable set search_path = '' as $$
  select value is null or (length(value) <= 300 and value ~ '^/images/[a-zA-Z0-9._/-]+\.(png|jpe?g|webp|avif)$' and value !~ '(^|/)\.\.?(/|$)')
$$;

create function app_private.admin_course_checks(target text, edition text) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'catalog', length(trim(v.title))>=5 and length(trim(coalesce(v.catalog_fields->>'summary','')))>0 and length(trim(coalesce(v.catalog_fields->>'description','')))>0,
    'cover', coalesce(v.catalog_fields#>>'{cover,asset}','') ~ '^[a-z0-9]+(-[a-z0-9]+)*$',
    'goals', coalesce(jsonb_array_length(case when jsonb_typeof(v.catalog_fields->'goals')='array' then v.catalog_fields->'goals' end),0)>0,
    'requirements', coalesce(jsonb_array_length(case when jsonb_typeof(v.catalog_fields->'prerequisites')='array' then v.catalog_fields->'prerequisites' end),0)>0,
    'program', exists(select 1 from public.modules m where (m.course_id,m.version)=($1,$2)) and not exists (
      select 1 from public.modules m where (m.course_id,m.version)=($1,$2) and not exists (
        select 1 from public.lessons l where (l.course_id,l.version,l.module_position)=(m.course_id,m.version,m.position) and l.lms_published)),
    'lessons', exists (select 1 from public.lessons l where (l.course_id,l.version)=($1,$2) and l.lms_published) and not exists (
      select 1 from public.lessons l left join public.lesson_bodies b on (b.course_id,b.version,b.module_position,b.position)=(l.course_id,l.version,l.module_position,l.position)
      where (l.course_id,l.version)=($1,$2) and ((l.required and not l.lms_published) or (l.lms_published and b.lms_content is null))),
    'materials', coalesce(jsonb_array_length(case when jsonb_typeof(v.catalog_fields->'formats')='array' then v.catalog_fields->'formats' end),0)=0
      or exists(select 1 from public.materials m join storage.objects o on o.bucket_id='kursavio-private-materials' and o.name=m.object_key
        where (m.course_id,m.version)=($1,$2) and m.published),
    'handbook', not exists(select 1 from jsonb_array_elements_text(case when jsonb_typeof(v.catalog_fields->'formats')='array' then v.catalog_fields->'formats' else '[]' end) f where f~* 'pdf|podręcznik')
      or exists(select 1 from public.materials m join storage.objects o on o.bucket_id='kursavio-private-materials' and o.name=m.object_key
        where (m.course_id,m.version)=($1,$2) and m.kind='pdf' and m.published),
    'quizzes', not exists (
      select 1 from public.modules m where (m.course_id,m.version)=($1,$2) and not exists (
        select 1 from app_private.assessments a where (a.course_id,a.course_version,a.module_position)=($1,$2,m.position) and a.current and a.kind in ('lesson','module')))
      and exists(select 1 from app_private.assessments a where (a.course_id,a.course_version)=($1,$2) and a.current and a.kind<>'final'),
    'exam', exists(select 1 from app_private.assessments a where (a.course_id,a.course_version)=($1,$2) and a.current and a.kind='final'),
    'certificate', coalesce(v.catalog_fields->>'certificate','false')<>'true' or (exists (
        select 1 from app_private.certificate_programs p where (p.course_id,p.course_version)=($1,$2))
      and exists(select 1 from app_private.assessments a where (a.course_id,a.course_version)=($1,$2) and a.current and a.grants_certificate)),
    'seo', length(trim(coalesce(v.catalog_fields#>>'{seo,title}','')))>0 and length(trim(coalesce(v.catalog_fields#>>'{seo,description}','')))>0,
    'price', exists(select 1 from public.products p join public.prices x on p.id=x.product_id where p.course_id=target and x.ends_at is null and (x.amount_grosze>0 or coalesce(v.catalog_fields->>'draftAccess',c.access::text)<>'paid'))
  )
  from public.course_versions v join public.courses c on c.id=v.course_id where (v.course_id,v.version)=($1,$2)
$$;

create function app_private.admin_course_gate(target text, edition text, mode public.course_access) returns boolean
language sql stable set search_path = '' as $$
  select mode<>'public_sample' and exists(
    select 1 from app_private.course_editorial e join public.course_versions v using(course_id,version)
    where (e.course_id,e.version)=($1,$2) and e.workflow='approved' and e.reviewer is not null and e.reviewed_at is not null
      and e.review @> '{"design":true,"illustrations":true,"practice":true,"solutions":true,"technical":true,"substantive":true,"rights":true}'
      and (coalesce(v.catalog_fields->>'expertReview','false')<>'true' or e.review @> '{"expert":true}')
  ) and coalesce((select bool_and(value='true'::jsonb) from jsonb_each(app_private.admin_course_checks($1,$2))),false)
$$;

create function app_private.admin_guard_publish() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status='published' and (tg_op='INSERT' or old.status<>'published' or old.current_version is distinct from new.current_version or (old.archived_at is not null and new.archived_at is null)) then
    -- Privileged migration and existing offline pilot seeds use their own database connection.
    if session_user <> 'postgres' or auth.uid() is not null then
      if not app_private.admin_course_gate(new.id,new.current_version,new.access) then
        raise exception 'admin_publication_incomplete' using errcode='23514';
      end if;
    end if;
  end if;
  return new;
end
$$;
create trigger admin_course_publication before insert or update of status,current_version,archived_at on public.courses
for each row execute function app_private.admin_guard_publish();

create or replace function app_private.can_read_course(target text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.courses c join public.categories cat on cat.id=c.category_id
    where c.id=target and c.status='published' and (
      (c.access='public_sample' and cat.visible and c.archived_at is null) or (
        c.access<>'public_sample'
        and exists(select 1 from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null)
        and not exists(select 1 from app_private.account_suspensions s where s.user_id=auth.uid())
        and ((c.access='account_free' and cat.visible and c.archived_at is null) or exists (
          select 1 from public.course_entitlements a where (a.user_id,a.course_id)=(auth.uid(),c.id)
            and a.revoked_at is null and (a.expires_at is null or a.expires_at>statement_timestamp())
        ))
      )
    )
  )
$$;

create or replace function public.lms_enroll_free(course_slug text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare target text;
begin
  select c.id into target from public.courses c
    join public.course_versions v on (v.course_id,v.version) = (c.id,c.current_version)
    where c.slug = course_slug and c.archived_at is null and c.access = 'account_free' and v.lms_enabled
      and app_private.can_read_course(c.id) and auth.uid() is not null
      and exists (select 1 from public.lessons l join public.lesson_bodies b on (b.course_id,b.version,b.module_position,b.position)=(l.course_id,l.version,l.module_position,l.position)
        where (l.course_id,l.version) = (c.id,c.current_version) and l.lms_published
          and (b.lms_content is not null or length(b.markdown) > 0));
  if target is null then raise exception 'course_unavailable' using errcode = '42501'; end if;
  perform app_private.grant_course_access(auth.uid(), target, 'free_enrollment', 'self');
  return app_private.lms_can_open(target);
end
$$;

create function public.admin_capabilities() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('role',r.role,'mfa',coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'aal'='aal2',false))
  from public.user_roles r where r.user_id=auth.uid()
    and not exists(select 1 from app_private.account_suspensions s where s.user_id=r.user_id)
$$;

-- The original public RPC must enforce the same step-up as the new console.
create or replace function public.set_account_role(target uuid, new_role public.account_role) returns void
language plpgsql security definer set search_path = '' as $$
declare before_role public.account_role;
begin
  lock table public.user_roles in share row exclusive mode;
  perform app_private.admin_need('owner',true);
  if target is null or target=auth.uid() then raise exception 'forbidden' using errcode='42501'; end if;
  select r.role into before_role from public.user_roles r join auth.users u on u.id=r.user_id
    where r.user_id=target and u.email_confirmed_at is not null for update of r;
  if not found then raise exception 'account_unavailable'; end if;
  if before_role is distinct from new_role then
    update public.user_roles set role=new_role where user_id=target;
    insert into public.admin_audit(actor_id,subject_id,action,detail)
      values(auth.uid(),target,'role_changed',jsonb_build_object('before',before_role,'after',new_role));
  end if;
end
$$;

revoke all on function app_private.admin_can(text),app_private.admin_need(text,boolean),
  app_private.admin_audit_event(text,text,jsonb,uuid),app_private.admin_page(jsonb,bigint,integer,integer),
  app_private.safe_public_image(text),app_private.admin_course_checks(text,text),
  app_private.admin_course_gate(text,text,public.course_access),app_private.admin_guard_publish(),
  public.admin_capabilities() from public,anon,authenticated;
grant execute on function public.admin_capabilities() to authenticated;

create or replace function public.get_public_catalog() returns jsonb
language sql stable security definer set search_path = ''
as $$
  with public_courses as (
    select c.id, c.position, c.featured_position,
      jsonb_build_object(
        'id', c.id, 'slug', c.slug, 'category', c.category_id, 'subject', c.subject,
        'title', v.title, 'level', v.level, 'version', v.version, 'status', c.status,
        'access', c.access, 'price', pr.amount_grosze, 'publishedAt', c.published_at,
        'modules', coalesce(outline.program, '[]'::jsonb)
      ) || jsonb_build_object(
        'summary', v.catalog_fields->'summary', 'description', v.catalog_fields->'description',
        'goals', v.catalog_fields->'goals', 'audience', v.catalog_fields->'audience',
        'prerequisites', v.catalog_fields->'prerequisites', 'moduleCount', v.catalog_fields->'moduleCount',
        'lessonCount', v.catalog_fields->'lessonCount', 'minutes', v.catalog_fields->'minutes',
        'formats', v.catalog_fields->'formats', 'cover', v.catalog_fields->'cover',
        'tags', v.catalog_fields->'tags', 'seo', v.catalog_fields->'seo',
        'certificate', v.catalog_fields->'certificate', 'expertReview', case when c.status='published' then 'false'::jsonb else v.catalog_fields->'expertReview' end
      ) as entry
    from public.courses c
    join public.categories cat on cat.id = c.category_id and cat.visible
    join public.course_versions v on (v.course_id, v.version) = (c.id, c.current_version)
    join public.products prod on prod.course_id = c.id
    join public.prices pr on pr.product_id = prod.id and pr.ends_at is null
    left join lateral (
      select jsonb_agg(jsonb_build_object('title', m.outline_title, 'lessons', (
        select jsonb_agg(l.outline_title order by l.position)
        from public.lessons l
        where (l.course_id, l.version, l.module_position) = (m.course_id, m.version, m.position)
          and (c.status<>'published' or not v.lms_enabled or l.lms_published)
      )) order by m.position) as program
      from public.modules m where (m.course_id, m.version) = (c.id, c.current_version)
    ) outline on true
    where c.status in ('coming_soon','published') and c.archived_at is null
  ), public_offers as (
    select o.kind, o.position,
      jsonb_build_object('slug', o.slug, 'title', o.title, 'category', o.category_id, 'art', o.art,
        'price', p.amount_grosze, 'hours', o.hours, 'level', o.level, 'skills', o.skills,
        'description', o.description, 'image', o.image, 'seo', o.seo,
        'courses', coalesce((
          select jsonb_agg(substring(oc.course_id from 4)::integer order by oc.position)
          from public.offer_courses oc join public_courses c on c.id = oc.course_id
          where (oc.kind, oc.offer_slug) = (o.kind, o.slug)
        ), '[]'::jsonb)) entry
    from public.offers o
    join public.categories cat on cat.id = o.category_id and cat.visible
    join public.products prod on (prod.offer_kind, prod.offer_slug) = (o.kind, o.slug)
    join public.prices p on p.product_id = prod.id and p.ends_at is null
    where o.visible
  )
  select jsonb_build_object(
    'courses', coalesce((select jsonb_agg(jsonb_strip_nulls(entry) order by position) from public_courses), '[]'::jsonb),
    'featured', coalesce((select jsonb_agg(id order by featured_position) from public_courses where featured_position is not null), '[]'::jsonb),
    'categories', coalesce((select jsonb_agg((to_jsonb(c) - 'visible' - 'position' - 'admin_revision') ||
      jsonb_build_object('subjects', coalesce((select jsonb_agg(s.name order by s.position) from public.subcategories s where s.category_id = c.id), '[]'::jsonb)) order by c.position)
      from public.categories c where c.visible), '[]'::jsonb),
    'bundles', coalesce((select jsonb_agg(entry order by position) from public_offers where kind = 'pakiety'), '[]'::jsonb),
    'paths', coalesce((select jsonb_agg(entry order by position) from public_offers where kind = 'sciezki'), '[]'::jsonb),
    'premium', coalesce((select jsonb_object_agg(p.premium_days, pr.amount_grosze) from public.products p
      join public.prices pr on pr.product_id = p.id and pr.ends_at is null where p.premium_days is not null), '{}'::jsonb)
  );
$$;

create or replace function public.get_public_sample(course_slug text) returns text
language sql stable security definer set search_path = ''
as $$
  select b.markdown
  from public.courses c
  join public.categories cat on cat.id = c.category_id and cat.visible
  join public.lessons l on (l.course_id, l.version) = (c.id, c.current_version) and l.public_preview
  join public.lesson_bodies b on (b.course_id, b.version, b.module_position, b.position) = (l.course_id, l.version, l.module_position, l.position)
  where c.slug = course_slug and c.archived_at is null and c.status = 'published' and c.access = 'public_sample'
  order by l.module_position, l.position limit 1
$$;
