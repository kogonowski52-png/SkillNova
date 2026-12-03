-- Carry reviewed package copy into the new draft, while preserving product identity.
alter function app_private.studio_install_course(app_private.studio_jobs,jsonb)
  rename to studio_install_course_v6;

create function app_private.studio_install_course(j app_private.studio_jobs, plan jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare
  metadata jsonb:=plan->'metadata';
  installed jsonb;
  course public.courses;
begin
  installed:=app_private.studio_install_course_v6(j,plan);
  if metadata->>'summary' is null or length(btrim(metadata->>'summary')) not between 1 and 500
    or metadata->>'description' is null or length(btrim(metadata->>'description')) not between 1 and 15000
    or not app_private.admin_text_list(metadata->'goals',40,220)
    or not app_private.admin_text_list(metadata->'audience',40,220)
    or not app_private.admin_text_list(metadata->'prerequisites',40,220)
    or not app_private.admin_text_list(metadata->'formats',7,20)
    or exists(select 1 from jsonb_array_elements_text(metadata->'formats') f
      where f not in ('tekst','wideo','pdf','cwiczenia','quiz','pliki','audio'))
    or coalesce(metadata->>'minutes','') !~ '^[1-9][0-9]{0,4}$'
    or (metadata->>'minutes')::integer not between 1 and 30000
    or metadata#>>'{seo,title}' is null or length(btrim(metadata#>>'{seo,title}')) not between 1 and 180
    or metadata#>>'{seo,description}' is null or length(btrim(metadata#>>'{seo,description}')) not between 1 and 400
    or jsonb_typeof(metadata->'certificate') is distinct from 'boolean'
    or jsonb_typeof(metadata->'expertReview') is distinct from 'boolean'
  then raise exception 'admin_invalid_data'; end if;

  select * into course from public.courses c where c.id=j.course_id;
  if course.status='published' and course.current_version=j.version then
    raise exception 'admin_create_version' using errcode='23514';
  end if;
  update public.course_versions v
  set catalog_fields=v.catalog_fields||jsonb_build_object(
    'summary',metadata->'summary','description',metadata->'description',
    'goals',metadata->'goals','audience',metadata->'audience',
    'prerequisites',metadata->'prerequisites','formats',metadata->'formats','minutes',metadata->'minutes',
    'seo',jsonb_build_object('title',metadata#>'{seo,title}','description',metadata#>'{seo,description}'),
    'certificate',metadata->'certificate',
    'expertReview',coalesce(v.catalog_fields->'expertReview'='true'::jsonb,false) or metadata->'expertReview'='true'::jsonb,
    'moduleCount',jsonb_array_length(plan->'modules'),'lessonCount',jsonb_array_length(plan->'lessons')
  )
  where (v.course_id,v.version)=(j.course_id,j.version);
  return installed;
end $$;

revoke all on function app_private.studio_install_course(app_private.studio_jobs,jsonb) from public,anon,authenticated;

create function public.studio_batch_enqueue(selection jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare item jsonb; total integer;
begin
  perform app_private.admin_need('publish',true);
  if jsonb_typeof(selection) is distinct from 'array' or octet_length(selection::text)>2600 then
    raise exception 'admin_invalid_data';
  end if;
  total:=jsonb_array_length(selection);
  if total not between 1 and 12 or exists(
    select 1 from jsonb_array_elements(selection) r
    where jsonb_typeof(r) is distinct from 'object'
      or coalesce(r->>'id','') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      or coalesce(r->>'digest','') !~ '^[0-9a-f]{64}$'
  ) or (select count(distinct r->>'id') from jsonb_array_elements(selection) r)<>total then
    raise exception 'admin_invalid_data';
  end if;
  for item in select r from jsonb_array_elements(selection) r order by r->>'id' loop
    perform public.studio_jobs_write('enqueue',jsonb_build_object(
      'job',item->>'id','digest',item->>'digest','confirmed',true));
  end loop;
  return total;
end $$;

revoke all on function public.studio_batch_enqueue(jsonb) from public,anon;
grant execute on function public.studio_batch_enqueue(jsonb) to authenticated;

create function public.studio_production_categories() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  perform app_private.admin_need('author');
  with editions as materialized (
    select c.id,c.category_id,c.status,c.current_version,
      coalesce(edition.version,c.current_version) as version
    from public.courses c
    left join lateral (
      select v.version from public.course_versions v where v.course_id=c.id
      and string_to_array(v.version,'.')::integer[]>string_to_array(c.current_version,'.')::integer[]
      order by string_to_array(v.version,'.')::integer[] desc limit 1
    ) edition on true
    where c.archived_at is null
  ), written as (
    select b.course_id,b.version,count(*) as lessons
    from public.lesson_bodies b join editions w on (b.course_id,b.version)=(w.id,w.version)
    where b.lms_content is not null group by b.course_id,b.version
  ), by_category as (
    select cat.id,cat.name,count(*) total,
      count(*) filter(where coalesce(wr.lessons,0)>0) with_content,
      coalesce(sum(wr.lessons),0) written,
      count(*) filter(where editor.workflow='review') pending_review,
      count(*) filter(where editor.workflow='approved' or (e.status='published' and e.current_version=e.version)) ready
    from editions e join public.categories cat on cat.id=e.category_id
    left join written wr on (wr.course_id,wr.version)=(e.id,e.version)
    left join app_private.course_editorial editor on (editor.course_id,editor.version)=(e.id,e.version)
    group by cat.id,cat.name
  )
  select coalesce(jsonb_agg(to_jsonb(by_category) order by name),'[]') into result from by_category;
  return result;
end $$;

revoke all on function public.studio_production_categories() from public,anon;
grant execute on function public.studio_production_categories() to authenticated;
