-- Keep LMS and storefront display order independent from stable lesson keys.
create or replace function public.lms_outline(course_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select app_private.lms_card(c,v) || jsonb_build_object('modules', case when app_private.lms_can_open(c.id) then (
    select coalesce(jsonb_agg(jsonb_build_object('number',m.position,'title',m.outline_title,'lessons',(
      select coalesce(jsonb_agg(jsonb_build_object(
        'slug',l.lms_slug,'number',l.position,'title',case when l.lms_published then l.outline_title else 'Lekcja niedostępna' end,'minutes',l.minutes,'format',l.format,
        'available',l.lms_published and coalesce(b.lms_content is not null or length(b.markdown)>0,false),
        'required',l.required,'completed',p.completed_at is not null) order by coalesce(l.studio_order,l.position),l.position),'[]'::jsonb)
      from public.lessons l left join public.lesson_bodies b on (b.course_id,b.version,b.module_position,b.position)=(l.course_id,l.version,l.module_position,l.position)
      left join public.learning_progress p on
        (p.user_id,p.course_id,p.version,p.module_position,p.lesson_position) =
        (auth.uid(),l.course_id,l.version,l.module_position,l.position)
      where (l.course_id,l.version,l.module_position) = (m.course_id,m.version,m.position) and l.lms_slug is not null
    )) order by coalesce(m.studio_order,m.position),m.position),'[]'::jsonb)
    from public.modules m where (m.course_id,m.version) = (c.id,v.version)
  ) else '[]'::jsonb end)
  from public.courses c join public.course_versions v on (v.course_id,v.version) = (c.id,c.current_version)
  join public.categories cat on cat.id=c.category_id
  where c.slug=course_slug and c.status='published' and v.lms_enabled and c.access <> 'public_sample'
    and app_private.assessment_user() is not null and (app_private.lms_can_open(c.id) or (cat.visible and c.archived_at is null and c.access='account_free')
      or exists(select 1 from public.enrollments e where e.user_id=auth.uid() and e.course_id=c.id)
      or (cat.visible and c.archived_at is null and exists(select 1 from public.products p where p.course_id=c.id)))
$$;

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
        select jsonb_agg(l.outline_title order by coalesce(l.studio_order,l.position),l.position)
        from public.lessons l
        where (l.course_id, l.version, l.module_position) = (m.course_id, m.version, m.position)
          and (c.status<>'published' or not v.lms_enabled or l.lms_published)
      )) order by coalesce(m.studio_order,m.position),m.position) as program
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

create or replace function app_private.admin_course_gate(target text, edition text, mode public.course_access) returns boolean
language sql stable set search_path = '' as $$
  select mode<>'public_sample' and exists(
    select 1 from app_private.course_editorial e join public.course_versions v using(course_id,version)
    where (e.course_id,e.version)=($1,$2) and e.workflow='approved' and e.reviewer is not null and e.reviewed_at is not null
      and e.review @> '{"design":true,"illustrations":true,"practice":true,"solutions":true,"technical":true,"substantive":true,"rights":true}'
      and (coalesce(v.catalog_fields->>'expertReview','false')<>'true' or e.review @> '{"expert":true}')
  ) and coalesce((select bool_and(value='true'::jsonb) from jsonb_each(app_private.admin_course_checks($1,$2))),false)
  and not exists(select 1 from app_private.studio_review_notes n where (n.course_id,n.version)=($1,$2) and n.status='open')
  and not exists(
    select 1 from public.lessons l join public.lesson_bodies b using(course_id,version,module_position,position)
    where (l.course_id,l.version)=($1,$2) and l.studio_revision>0
      and (not app_private.studio_document_valid(b.lms_content)
        or not app_private.studio_document_links(b.lms_content,l.course_id,l.version,l.module_position,l.position)))
$$;
