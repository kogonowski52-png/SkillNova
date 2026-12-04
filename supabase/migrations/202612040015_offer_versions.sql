-- Keep catalogue offers and prices as the commercial identities. Private editions
-- are also used by the two Premium products.
create table app_private.offer_versions (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products,
  edition integer not null check(edition>0),
  title text not null check(length(title) between 5 and 180),
  description text not null check(length(description) between 10 and 4000),
  audience text not null check(length(audience) between 3 and 600),
  goals text[] not null check(cardinality(goals) between 1 and 20),
  requirements text not null check(length(requirements) between 3 and 1200),
  access_terms text not null check(length(access_terms) between 8 and 1200),
  completion_terms text not null check(length(completion_terms) between 8 and 1200),
  update_policy text not null default 'current_release' check(update_policy='current_release'),
  proposed_amount integer check(proposed_amount>0),
  price_id bigint references public.prices,
  project_required boolean not null default false,
  certificate_program boolean not null default false,
  status text not null default 'draft' check(status in ('draft','approved','archived')),
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  approved_by uuid references auth.users on delete set null,
  approved_at timestamptz,
  note text not null check(length(note) between 8 and 1000),
  unique(product_id,edition),
  check(status<>'approved' or (approved_at is not null and price_id is not null))
);
create unique index offer_one_active_edition on app_private.offer_versions(product_id) where status='approved';
create table app_private.offer_version_courses (
  edition_id uuid not null references app_private.offer_versions,
  course_id text not null references public.courses,
  position integer not null check(position between 1 and 1000),
  assessment_id uuid references app_private.assessments,
  primary key(edition_id,course_id),
  unique(edition_id,position)
);

-- A local fixture may exercise the same durations without replacing the real
-- Premium rows or their owner-managed prices.
alter table public.products drop constraint products_premium_days_key;
create unique index products_premium_public_days on public.products(premium_days)
  where id !~ '^test-commerce-' and premium_days is not null;
create unique index products_premium_test_days on public.products(premium_days)
  where id ~ '^test-commerce-' and premium_days is not null;

alter table app_private.order_items add column offer_snapshot jsonb;
alter table app_private.order_items add column product_kind text not null default 'course'
  check(product_kind in ('course','bundle','path','premium30','premium365'));
update app_private.order_items i set product_kind='bundle'
  from public.products p where p.id=i.product_id and p.offer_kind='pakiety';
alter table app_private.order_item_courses
  add column position integer not null default 0,
  add column required_assessment uuid references app_private.assessments,
  add column required_quizzes uuid[] not null default '{}';

alter table public.course_entitlements add column starts_at timestamptz;
alter table public.course_entitlements add check(starts_at is null or (
  starts_at>=granted_at and expires_at is not null and starts_at<expires_at));
create table app_private.premium_periods (
  item_id uuid primary key,
  order_id uuid not null,
  user_id uuid references auth.users on delete set null,
  days integer not null check(days in (30,365)),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  renewed boolean not null,
  revoked_at timestamptz,
  foreign key(order_id,item_id) references app_private.order_items(order_id,id),
  check(ends_at=starts_at+make_interval(hours=>days*24))
);
create index premium_user_timeline on app_private.premium_periods(user_id,ends_at desc)
  where revoked_at is null;
create index premium_period_monitor on app_private.premium_periods(ends_at,starts_at)
  where revoked_at is null;

alter table app_private.offer_versions enable row level security;
alter table app_private.offer_version_courses enable row level security;
alter table app_private.premium_periods enable row level security;
revoke all on app_private.offer_versions,app_private.offer_version_courses,app_private.premium_periods from public,anon,authenticated;

create function app_private.offer_course_ready(target text) returns boolean
language sql stable set search_path='' as $$
  select exists(
    select 1 from public.courses c join public.course_versions v on (v.course_id,v.version)=(c.id,c.current_version)
    join public.categories cat on cat.id=c.category_id and cat.visible
    where c.id=target and c.status='published' and c.archived_at is null and c.access='paid' and v.lms_enabled
      and app_private.admin_course_gate(c.id,v.version,c.access)
      and not exists(select 1 from public.materials m where (m.course_id,m.version)=(c.id,v.version) and m.published
        and not exists(select 1 from storage.objects obj
          where obj.bucket_id='kursavio-private-materials' and obj.name=m.object_key))
  )
$$;

create function app_private.offer_program_ready(edition_id uuid) returns boolean
language sql stable set search_path='' as $$
  select coalesce(bool_and(app_private.offer_course_ready(m.course_id) and
    (m.assessment_id is null or exists(select 1 from app_private.assessments a
      join public.courses c on (c.id,c.current_version)=(a.course_id,a.course_version)
      where a.id=m.assessment_id and a.course_id=m.course_id and a.current and a.kind='final'))),false)
  from app_private.offer_version_courses m where m.edition_id=$1
$$;

create function app_private.entitlement_active(g public.course_entitlements) returns boolean
language sql stable set search_path='' as $$
  select g.revoked_at is null and (g.starts_at is null or g.starts_at<=statement_timestamp())
    and (g.expires_at is null or g.expires_at>statement_timestamp())
$$;

create or replace function app_private.can_read_course(target text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(
    select 1 from public.courses c join public.categories cat on cat.id=c.category_id
    where c.id=target and c.status='published' and (
      (c.access='public_sample' and cat.visible and c.archived_at is null) or (
        c.access<>'public_sample'
        and exists(select 1 from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null)
        and not exists(select 1 from app_private.account_suspensions s where s.user_id=auth.uid())
        and ((c.access='account_free' and cat.visible and c.archived_at is null) or exists (
          select 1 from public.course_entitlements g where (g.user_id,g.course_id)=(auth.uid(),c.id)
            and app_private.entitlement_active(g)
        ))
      )
    )
  )
$$;

create or replace function app_private.lms_can_open(target text) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and app_private.can_read_course(target) and exists(
    select 1 from public.courses c
    join public.course_versions v on (v.course_id,v.version)=(c.id,c.current_version)
    where c.id=target and v.lms_enabled and c.access<>'public_sample'
      and (c.access<>'account_free' or exists (select 1 from public.course_entitlements g
        where (g.user_id,g.course_id)=(auth.uid(),c.id) and app_private.entitlement_active(g)))
  )
$$;

revoke all on function app_private.offer_course_ready(text),app_private.offer_program_ready(uuid),
  app_private.entitlement_active(public.course_entitlements) from public,anon,authenticated;
