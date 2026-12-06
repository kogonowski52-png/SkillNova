-- Publish only the sitemap projection of effective entries.
create function public.website_sitemap_flags(targets text[]) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_object_agg(hit.path, jsonb_strip_nulls(jsonb_build_object(
    'canonical',hit.content->>'canonical','index',hit.content->'index'
  ))),'{}'::jsonb)
  from (
    select distinct on (x.content->>'path')
      x.content->>'path' as path,x.content
    from app_private.website_editions x join app_private.website_entries e using(kind,slug)
    where cardinality(targets) between 1 and 250
      and x.kind='seo' and not e.archived and x.effective_at<=statement_timestamp()
      and x.content->>'path'=any(targets)
    order by x.content->>'path',x.effective_at desc,x.edition desc,x.slug
  ) hit
$$;
revoke all on function public.website_sitemap_flags(text[]) from public,anon,authenticated;
grant execute on function public.website_sitemap_flags(text[]) to anon,authenticated;

-- Serialize changes before validating the existing redirect graph.
create function app_private.website_redirect_edge() returns trigger
language plpgsql set search_path='' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(1106001);
  if exists (
    select 1 from app_private.website_redirects r
    where r.old_path=new.new_path or r.new_path=new.old_path
  ) then raise exception 'admin_redirect_chain'; end if;
  return new;
end
$$;
revoke all on function app_private.website_redirect_edge() from public,anon,authenticated;
create trigger website_redirect_edge before insert or update of new_path
  on app_private.website_redirects for each row execute function app_private.website_redirect_edge();

create function app_private.website_blog_fields() returns trigger
language plpgsql set search_path='' as $$
declare source jsonb;
begin
  if new.kind<>'blog' then return new; end if;
  if new.content ? 'updated' then
    if coalesce(new.content->>'updated','') !~ '^\d{4}-\d{2}-\d{2}$' then
      raise exception 'admin_invalid_date';
    end if;
    perform (new.content->>'updated')::date;
  end if;
  if new.content ? 'related_courses' then
    if jsonb_typeof(new.content->'related_courses')<>'array'
       or jsonb_array_length(new.content->'related_courses')>8
       or exists(select 1 from jsonb_array_elements_text(new.content->'related_courses') course
         where course is null or course !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(course)>110)
    then raise exception 'admin_invalid_data'; end if;
  end if;
  if new.content ? 'sources' then
    if jsonb_typeof(new.content->'sources')<>'array' or jsonb_array_length(new.content->'sources')>15 then
      raise exception 'admin_invalid_data';
    end if;
    for source in select jsonb_array_elements(new.content->'sources') loop
      if jsonb_typeof(source)<>'array' or jsonb_array_length(source)<>2
        or coalesce(length(source->>0),0) not between 1 and 200
        or coalesce(length(source->>1),0) not between 12 and 600
        or (source->>1) !~ '^https://[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+([/?#][^[:space:]]*)?$'
      then raise exception 'admin_invalid_data'; end if;
    end loop;
  end if;
  return new;
end
$$;
revoke all on function app_private.website_blog_fields() from public,anon,authenticated;
create trigger website_blog_fields before insert or update of content on app_private.website_editions
  for each row execute function app_private.website_blog_fields();

create or replace function public.website_seo(path text) returns jsonb
language sql stable security definer set search_path='' as $$
  select x.content from app_private.website_editions x join app_private.website_entries e using(kind,slug)
  where x.kind='seo' and not e.archived and x.effective_at<=statement_timestamp() and x.content->>'path'=$1
  order by x.effective_at desc,x.edition desc,x.slug limit 1
$$;
