create table app_private.website_entries (
  kind text not null check(kind in ('home','blog','policy','seo')),
  slug text not null check(length(slug)<=120 and slug~'^[a-z0-9]+(-[a-z0-9]+)*$'),
  revision integer not null default 0,
  current_edition integer,
  archived boolean not null default false,
  primary key(kind,slug)
);
create table app_private.website_editions (
  kind text not null,
  slug text not null,
  edition integer not null check(edition>0),
  content jsonb not null check(jsonb_typeof(content)='object' and octet_length(content::text)<=100000),
  author uuid references auth.users on delete set null,
  saved_at timestamptz not null default now(),
  effective_at timestamptz,
  primary key(kind,slug,edition),
  foreign key(kind,slug) references app_private.website_entries
);
alter table app_private.website_entries add constraint website_revision_pointer foreign key(kind,slug,current_edition)
  references app_private.website_editions(kind,slug,edition) deferrable initially deferred;
create index site_content_effective on app_private.website_editions(kind,slug,effective_at desc,edition desc) where effective_at is not null;
create table app_private.website_redirects (
  old_path text primary key,
  new_path text not null,
  changed_at timestamptz not null default now(),
  check(old_path<>new_path)
);
alter table app_private.website_entries enable row level security;
alter table app_private.website_editions enable row level security;
alter table app_private.website_redirects enable row level security;
revoke all on app_private.website_entries,app_private.website_editions,app_private.website_redirects from public,anon,authenticated;

create function app_private.admin_internal_link(value text) returns boolean language sql immutable set search_path='' as $$
  select length(value)<=350 and value~'^/([a-z0-9-]+/)*[a-z0-9-]*$'
    and value !~ '^/(administracja|panel|konto|auth|podejscia|nauka|certyfikaty|materialy)(/|$)'
$$;

create function app_private.admin_content_valid(content_kind text,data jsonb, final boolean) returns boolean
language plpgsql stable set search_path='' as $$
declare item jsonb; key_name text; text_value text;
begin
  if data is null or jsonb_typeof(data)<>'object' or octet_length(data::text)>100000 then return false; end if;
  if content_kind='blog' then
    if length(coalesce(data->>'title','')) not between 5 and 180
      or length(coalesce(data->>'description','')) not between 8 and 600
      or length(coalesce(data->>'category','')) not between 2 and 100
      or coalesce((data->>'minutes')::integer,0) not between 1 and 120
      or not app_private.safe_public_image(nullif(data->>'image',''))
      or not app_private.admin_text_list(data->'tags',30,100)
      or jsonb_typeof(data->'sections') is distinct from 'array' or jsonb_array_length(data->'sections') not between 1 and 40 then return false; end if;
    for item in select jsonb_array_elements(data->'sections') loop
      if jsonb_typeof(item)<>'array' or jsonb_array_length(item)<>2 or not app_private.admin_text_list(item,2,16000) then return false; end if;
    end loop;
    return coalesce(length(data->>'seo_title'),0)<=180 and coalesce(length(data->>'seo_description'),0)<=400;
  elsif content_kind='home' then
    if exists(select 1 from jsonb_object_keys(data) k where k not in ('headline','description','image','primary_label','primary_href',
      'secondary_label','secondary_href','courses','categories','bundles','paths','benefits','faq','notice','email','footer')) then return false; end if;
    foreach key_name in array array['headline','description','primary_label','secondary_label','notice','email','footer'] loop
      if data ? key_name and (jsonb_typeof(data->key_name)<>'string' or length(data->>key_name)>1000) then return false; end if;
    end loop;
    foreach key_name in array array['primary_href','secondary_href'] loop
      if data ? key_name and not coalesce(app_private.admin_internal_link(data->>key_name),false) then return false; end if;
    end loop;
    if not app_private.safe_public_image(nullif(data->>'image','')) or (coalesce(data->>'email','')<>'' and data->>'email' !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$') then return false; end if;
    foreach key_name in array array['courses','categories','bundles','paths'] loop
      if data ? key_name and not app_private.admin_text_list(data->key_name,20,120) then return false; end if;
    end loop;
    foreach key_name in array array['benefits','faq'] loop
      if data ? key_name then
        if jsonb_typeof(data->key_name)<>'array' or jsonb_array_length(data->key_name)>14 then return false; end if;
        for item in select jsonb_array_elements(data->key_name) loop
          if not app_private.admin_text_list(item,2,800) or jsonb_array_length(item)<>2 then return false; end if;
        end loop;
      end if;
    end loop;
    if final and ((data ? 'headline' and length(trim(data->>'headline'))<5)
      or (data ? 'description' and length(trim(data->>'description'))<8)
      or (data ? 'primary_label' and length(trim(data->>'primary_label'))<2)
      or (data ? 'secondary_label' and length(trim(data->>'secondary_label'))<2)) then return false; end if;
    return true;
  elsif content_kind='seo' then
    text_value:=data->>'path';
    return coalesce(app_private.admin_internal_link(text_value),false)
      and length(coalesce(data->>'title','')) between 5 and 180 and length(coalesce(data->>'description','')) between 8 and 400
      and app_private.safe_public_image(nullif(data->>'image',''))
      and (nullif(data->>'canonical','') is null or coalesce(app_private.admin_internal_link(data->>'canonical'),false))
      and (not (data ? 'index') or jsonb_typeof(data->'index')='boolean');
  elsif content_kind='policy' then
    return length(coalesce(data->>'title','')) between 5 and 180 and length(coalesce(data->>'body','')) between 20 and 80000;
  end if;
  return false;
exception when data_exception then return false;
end
$$;

create function public.website_public(content_kind text,target text default null) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('slug',e.slug,'archived',e.archived,'active',x.edition is not null,
    'data',case when not e.archived then x.content else null end,'date',case when not e.archived then x.effective_at else null end)
    order by x.effective_at desc nulls last,e.slug),'[]')
  from (select d.* from app_private.website_entries d where d.kind=$1 and ($2 is null or d.slug=$2)
    and (d.archived or exists(select 1 from app_private.website_editions p where (p.kind,p.slug)=(d.kind,d.slug) and p.effective_at<=statement_timestamp()))
    order by d.slug limit 300) e
  left join lateral (select v.edition,v.content,v.effective_at from app_private.website_editions v
    where (v.kind,v.slug)=(e.kind,e.slug) and v.effective_at<=statement_timestamp() order by v.effective_at desc,v.edition desc limit 1) x on true
  where $1 in ('home','blog','policy','seo')
$$;

create function public.website_redirect(path text) returns text
language sql stable security definer set search_path='' as $$
  select r.new_path from app_private.website_redirects r where r.old_path=$1 and app_private.admin_internal_link(r.new_path)
$$;

create function public.admin_content(section text,filters jsonb default '{}') returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare k text:=filters->>'kind'; target text:=filters->>'slug'; result jsonb;
begin
  perform app_private.admin_need(case when section='legal' or k='policy' then 'owner' else 'website' end);
  case section
  when 'entries' then
    select coalesce(jsonb_agg(to_jsonb(e)||jsonb_build_object('title',v.content->>'title','effective_at',v.effective_at) order by e.slug),'[]') into result
    from app_private.website_entries e left join app_private.website_editions v on (v.kind,v.slug,v.edition)=(e.kind,e.slug,e.current_edition)
    where e.kind=k;
  when 'entry' then
    select to_jsonb(e)||jsonb_build_object('data',v.content,'history',coalesce(
      (select jsonb_agg(to_jsonb(j) order by j.edition desc) from (select x.edition,x.saved_at,x.effective_at from app_private.website_editions x
        where (x.kind,x.slug)=(e.kind,e.slug) order by x.edition desc limit 50) j),'[]')) into result
    from app_private.website_entries e left join app_private.website_editions v on (v.kind,v.slug,v.edition)=(e.kind,e.slug,coalesce((filters->>'edition')::integer,e.current_edition))
    where (e.kind,e.slug)=(k,target);
  when 'seo' then
    with pages as (
      select c.id as id,'/kursy/'||c.slug as path,v.catalog_fields#>>'{seo,title}' as title,v.catalog_fields#>>'{seo,description}' as description,
        v.catalog_fields#>>'{cover,asset}' image,c.status='published' and c.archived_at is null eligible
      from public.courses c join public.course_versions v on (v.course_id,v.version)=(c.id,c.current_version)
    ), checked as (
      select *,count(*) over(partition by lower(trim(title)))>1 as repeated_title,
        count(*) over(partition by lower(trim(description)))>1 as repeated_description from pages
    )
    select jsonb_build_object('pages',coalesce((select jsonb_agg(to_jsonb(p)) from (select * from checked
      where (coalesce(filters->>'q','')='' or strpos(lower(path),lower(filters->>'q'))>0)
      order by id offset ((least(10000,greatest(1,coalesce((filters->>'page')::integer,1)))-1)*25) limit 25) p),'[]'),
      'total',(select count(*) from checked where coalesce(filters->>'q','')='' or strpos(lower(path),lower(filters->>'q'))>0),
      'redirects',coalesce((select jsonb_agg(to_jsonb(r)) from (select old_path,new_path,changed_at from app_private.website_redirects order by changed_at desc limit 50) r),'[]')) into result;
  when 'legal' then
    select coalesce(jsonb_agg(to_jsonb(d)||jsonb_build_object('consents',(select count(*) from public.consents c where (c.document_kind,c.document_version)=(d.kind,d.version))) order by d.kind,d.approved_at desc nulls first,d.version desc),'[]') into result
    from (select kind,version,title,approved_at,withdrawn_at,case when filters->>'version=selected' is not null then '' else body end as body
      from public.legal_documents order by approved_at desc nulls first limit 120) d;
  else raise exception 'admin_invalid_section';
  end case;
  return result;
end
$$;

create function public.admin_content_update(operation text,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare k text:=payload->>'kind'; target text:=payload->>'slug'; data jsonb:=payload->'value'; e app_private.website_entries;
  rev integer:=(payload->>'revision')::integer; next_edition integer; scheduled timestamptz;
  reason text:=trim(coalesce(payload->>'reason','')); previous public.legal_documents; requested_legal public.legal_kind;
  new_path text:=payload->>'to'; old_path text:=payload->>'from'; legal_version text:=payload->>'version'; text_body text;
begin
  if payload is null or jsonb_typeof(payload)<>'object' or octet_length(payload::text)>110000 then raise exception 'admin_invalid_data'; end if;
  perform app_private.admin_need(case when operation like 'legal_%' or k='policy' then 'owner'
    when operation in ('publish','restore','archive','redirect') then 'publish' else 'website' end,
    operation in ('publish','restore','archive','redirect','legal_publish','legal_withdraw'));
  if operation in ('publish','restore','archive','redirect','legal_publish','legal_withdraw') and length(reason) not between 8 and 600 then raise exception 'admin_reason_required'; end if;
  if operation='redirect' then
    if not coalesce(app_private.admin_internal_link(old_path),false) or not coalesce(app_private.admin_internal_link(new_path),false)
      or old_path='/' or old_path=new_path then raise exception 'admin_invalid_data'; end if;
    perform pg_advisory_xact_lock(hashtextextended('admin-redirects',0));
    if exists(select 1 from app_private.website_redirects r where r.old_path=new_path or r.new_path=old_path) then raise exception 'admin_redirect_chain'; end if;
    insert into app_private.website_redirects(old_path,new_path) values(old_path,new_path)
      on conflict (old_path) do update set new_path=excluded.new_path,changed_at=clock_timestamp();
    perform app_private.admin_audit_event('website_redirect_saved',old_path,jsonb_build_object('target',new_path,'reason',reason));
    return jsonb_build_object('id',old_path);
  elsif operation like 'legal_%' then
    requested_legal:=k::public.legal_kind;
    perform pg_advisory_xact_lock(hashtextextended('admin-legal-'||k,0));
    select * into previous from public.legal_documents d where (d.kind,d.version)=(requested_legal,legal_version);
    if operation='legal_save' then
      if previous.approved_at is not null then raise exception 'admin_immutable'; end if;
      text_body:=trim(coalesce(payload->>'body',''));
      if length(trim(coalesce(payload->>'title',''))) not between 5 and 180 or length(text_body) not between 20 and 80000 then raise exception 'admin_invalid_data'; end if;
      if coalesce(md5(previous.title||':'||previous.body),'') is distinct from coalesce(payload->>'expected','') then raise exception 'admin_conflict' using errcode='PT409'; end if;
      insert into public.legal_documents(kind,version,title,body) values(requested_legal,legal_version,trim(payload->>'title'),text_body)
        on conflict(kind,version) do update set title=excluded.title,body=excluded.body;
    elsif operation='legal_publish' then
      if not coalesce((payload->>'confirmed')::boolean,false) or previous.approved_at is not null or previous.version is null
        or md5(previous.title||':'||previous.body) is distinct from payload->>'expected' then raise exception 'admin_review_required'; end if;
      update public.legal_documents set approved_at=clock_timestamp() where (kind,version)=(requested_legal,legal_version);
    elsif operation='legal_withdraw' then
      if not coalesce((payload->>'confirmed')::boolean,false) then raise exception 'admin_review_required'; end if;
      if previous.approved_at is null or previous.withdrawn_at is not null then raise exception 'admin_immutable'; end if;
      update public.legal_documents set withdrawn_at=clock_timestamp() where (kind,version)=(requested_legal,legal_version);
    else raise exception 'admin_invalid_operation'; end if;
    perform app_private.admin_audit_event(operation,k||':'||legal_version,jsonb_strip_nulls(jsonb_build_object('reason',nullif(reason,''))));
    return jsonb_build_object('id',legal_version);
  end if;
  if k not in ('home','blog','seo','policy') or k is null or target is null or target !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then raise exception 'admin_invalid_data'; end if;
  perform pg_advisory_xact_lock(hashtextextended('admin-content:'||k||':'||target,0));
  select * into e from app_private.website_entries x where (x.kind,x.slug)=(k,target) for update;
  if coalesce(e.revision,0) is distinct from rev then raise exception 'admin_conflict' using errcode='PT409'; end if;
  if operation='save' then
    if not app_private.admin_content_valid(k,data,false) then raise exception 'admin_invalid_data'; end if;
    insert into app_private.website_entries(kind,slug) values(k,target) on conflict do nothing;
    next_edition:=rev+1;
    insert into app_private.website_editions(kind,slug,edition,content,author) values(k,target,next_edition,data,auth.uid());
    update app_private.website_entries set revision=next_edition,current_edition=next_edition where (kind,slug)=(k,target);
  elsif operation in ('publish','restore') then
    if not coalesce((payload->>'confirmed')::boolean,false) then raise exception 'admin_review_required'; end if;
    select x.content into data from app_private.website_editions x where (x.kind,x.slug,x.edition)=(k,target,
      case when operation='restore' then (payload->>'edition')::integer else e.current_edition end);
    if not app_private.admin_content_valid(k,data,true) then raise exception 'admin_invalid_data'; end if;
    scheduled:=case when payload->>'scheduled' ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$' then (payload->>'scheduled')::timestamp at time zone 'Europe/Warsaw' else coalesce(nullif(payload->>'scheduled','')::timestamptz,clock_timestamp()) end;
    if k<>'blog' or operation='restore' then scheduled:=clock_timestamp(); end if;
    next_edition:=rev+1;
    -- Superseded future releases must not unexpectedly replace a newer decision.
    update app_private.website_editions set effective_at=null where (kind,slug)=(k,target) and effective_at>clock_timestamp();
    insert into app_private.website_editions(kind,slug,edition,content,author,effective_at) values(k,target,next_edition,data,auth.uid(),scheduled);
    update app_private.website_entries set revision=next_edition,current_edition=next_edition,archived=false where (kind,slug)=(k,target);
  elsif operation='archive' then
    if not coalesce((payload->>'confirmed')::boolean,false) then raise exception 'admin_review_required'; end if;
    if e.kind is null and k<>'blog' then raise exception 'admin_missing'; end if;
    insert into app_private.website_entries(kind,slug,revision,archived) values(k,target,1,true)
      on conflict(kind,slug) do update set archived=true,revision=app_private.website_entries.revision+1;
  else raise exception 'admin_invalid_operation'; end if;
  perform app_private.admin_audit_event('website_'||operation,k||':'||target,jsonb_strip_nulls(jsonb_build_object('reason',nullif(reason,''),'edition',next_edition)));
  return jsonb_build_object('id',target,'edition',next_edition);
end
$$;

revoke all on function app_private.admin_internal_link(text),app_private.admin_content_valid(text,jsonb,boolean),public.website_public(text,text),public.website_redirect(text),
  public.admin_content(text,jsonb),public.admin_content_update(text,jsonb) from public,anon,authenticated;
grant execute on function public.website_public(text,text),public.website_redirect(text) to anon,authenticated;
grant execute on function public.admin_content(text,jsonb),public.admin_content_update(text,jsonb) to authenticated;
