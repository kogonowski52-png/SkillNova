create schema if not exists app_private;
revoke all on schema app_private from public, anon, authenticated;

create type public.course_status as enum ('draft', 'coming_soon', 'published');
create type public.course_access as enum ('public_sample', 'account_free', 'paid');
create type public.offer_kind as enum ('pakiety', 'sciezki');

create table public.categories (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  short text not null,
  description text not null,
  color text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  tint text not null check (tint ~ '^#[0-9a-fA-F]{6}$'),
  icon text not null,
  position integer not null check (position >= 0),
  visible boolean not null default true
);
create table public.subcategories (
  category_id text not null references public.categories on delete cascade,
  name text not null,
  position integer not null check (position >= 0),
  primary key (category_id, name)
);
create table public.courses (
  id text primary key check (id ~ '^SN-[0-9]{3,}$'),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  category_id text not null,
  subject text not null,
  status public.course_status not null default 'draft',
  access public.course_access not null default 'paid',
  current_version text not null,
  published_at date,
  position integer not null check (position >= 0),
  featured_position integer check (featured_position >= 0),
  foreign key (category_id, subject) references public.subcategories (category_id, name),
  check (status <> 'published' or published_at is not null)
);
create index courses_listing on public.courses (status, category_id, position);
create table public.course_versions (
  course_id text not null references public.courses on delete cascade,
  version text not null check (version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  title text not null,
  level text not null check (level in ('podstawowy', 'sredni', 'zaawansowany')),
  catalog_fields jsonb not null check (jsonb_typeof(catalog_fields) = 'object'),
  primary key (course_id, version)
);
alter table public.courses add constraint courses_current_version_fk
  foreign key (id, current_version) references public.course_versions (course_id, version) deferrable initially deferred;

create table public.modules (
  course_id text not null,
  version text not null,
  position integer not null check (position > 0),
  outline_title text not null,
  primary key (course_id, version, position),
  foreign key (course_id, version) references public.course_versions on delete cascade
);
create table public.lessons (
  course_id text not null,
  version text not null,
  module_position integer not null,
  position integer not null check (position > 0),
  outline_title text not null,
  public_preview boolean not null default false,
  primary key (course_id, version, module_position, position),
  foreign key (course_id, version, module_position) references public.modules on delete cascade
);
create table public.lesson_bodies (
  course_id text not null,
  version text not null,
  module_position integer not null,
  position integer not null,
  markdown text not null,
  primary key (course_id, version, module_position, position),
  foreign key (course_id, version, module_position, position) references public.lessons on delete cascade
);

create table public.offers (
  kind public.offer_kind not null,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  category_id text not null references public.categories,
  art integer not null check (art between 0 and 15),
  hours integer not null check (hours > 0),
  level text not null,
  skills text[] not null,
  position integer not null check (position >= 0),
  visible boolean not null default true,
  primary key (kind, slug)
);
create table public.offer_courses (
  kind public.offer_kind not null,
  offer_slug text not null,
  course_id text not null references public.courses,
  position integer not null check (position >= 0),
  primary key (kind, offer_slug, course_id),
  unique (kind, offer_slug, position),
  foreign key (kind, offer_slug) references public.offers on delete cascade
);
create index offer_courses_course_idx on public.offer_courses(course_id);
create table public.products (
  id text primary key,
  course_id text unique references public.courses,
  offer_kind public.offer_kind,
  offer_slug text,
  premium_days integer unique check (premium_days in (30, 365)),
  unique (offer_kind, offer_slug),
  foreign key (offer_kind, offer_slug) references public.offers match full,
  check (num_nonnulls(course_id, offer_slug, premium_days) = 1),
  enabled boolean not null default false
);
create table public.prices (
  id bigint generated always as identity primary key,
  product_id text not null references public.products,
  currency text not null default 'PLN' check (currency = 'PLN'),
  amount_grosze integer not null check (amount_grosze >= 0),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  check (ends_at is null or ends_at > starts_at)
);
create unique index prices_current on public.prices(product_id) where ends_at is null;
create table app_private.catalog_imports (id text primary key, imported_at timestamptz not null default now());

do $$
declare item text;
begin
  foreach item in array array['categories','subcategories','courses','course_versions','modules','lessons','lesson_bodies','offers','offer_courses','products','prices']
  loop
    execute format('alter table public.%I enable row level security', item);
    execute format('revoke all on public.%I from anon, authenticated, public', item);
  end loop;
end
$$;

-- The only anonymous projection deliberately exposes outline titles, never lesson bodies.
create function public.get_public_catalog() returns jsonb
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
        'certificate', v.catalog_fields->'certificate', 'expertReview', v.catalog_fields->'expertReview'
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
      )) order by m.position) as program
      from public.modules m where (m.course_id, m.version) = (c.id, c.current_version)
    ) outline on true
    where c.status in ('coming_soon','published')
  ), public_offers as (
    select o.kind, o.position,
      jsonb_build_object('slug', o.slug, 'title', o.title, 'category', o.category_id, 'art', o.art,
        'price', p.amount_grosze, 'hours', o.hours, 'level', o.level, 'skills', o.skills,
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
    'categories', coalesce((select jsonb_agg((to_jsonb(c) - 'visible' - 'position') ||
      jsonb_build_object('subjects', coalesce((select jsonb_agg(s.name order by s.position) from public.subcategories s where s.category_id = c.id), '[]'::jsonb)) order by c.position)
      from public.categories c where c.visible), '[]'::jsonb),
    'bundles', coalesce((select jsonb_agg(entry order by position) from public_offers where kind = 'pakiety'), '[]'::jsonb),
    'paths', coalesce((select jsonb_agg(entry order by position) from public_offers where kind = 'sciezki'), '[]'::jsonb),
    'premium', coalesce((select jsonb_object_agg(p.premium_days, pr.amount_grosze) from public.products p
      join public.prices pr on pr.product_id = p.id and pr.ends_at is null where p.premium_days is not null), '{}'::jsonb)
  );
$$;

create function public.get_public_sample(course_slug text) returns text
language sql stable security definer set search_path = ''
as $$
  select b.markdown
  from public.courses c
  join public.categories cat on cat.id = c.category_id and cat.visible
  join public.lessons l on (l.course_id, l.version) = (c.id, c.current_version) and l.public_preview
  join public.lesson_bodies b on (b.course_id, b.version, b.module_position, b.position) = (l.course_id, l.version, l.module_position, l.position)
  where c.slug = course_slug and c.status = 'published' and c.access = 'public_sample'
  order by l.module_position, l.position limit 1
$$;
revoke all on function public.get_public_catalog(), public.get_public_sample(text) from public;
grant execute on function public.get_public_catalog(), public.get_public_sample(text) to anon, authenticated;
