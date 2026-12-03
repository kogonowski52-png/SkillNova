create table app_private.media_attestation (
  singleton boolean primary key default true check(singleton),
  hmac_key text not null check(length(hmac_key)=64 and hmac_key~'^[0-9a-f]{64}$')
);
create table app_private.media_uploads (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users on delete set null,
  request_id uuid not null,
  course_id text not null, version text not null,module_position integer not null,lesson_position integer not null,
  file_name text not null check(length(file_name) between 1 and 180),
  description text not null default '' check(length(description)<=2000),
  extension text not null,
  expected_mime text not null,
  byte_size integer not null check(byte_size between 1 and 26214400),
  file_version text not null check(file_version~'^[0-9]+\.[0-9]+\.[0-9]+$'),
  object_key text not null unique,
  state text not null default 'reserved' check(state in ('reserved','ready','retired')),
  created_at timestamptz not null default now(),validated_at timestamptz,
  foreign key(course_id,version,module_position,lesson_position) references public.lessons(course_id,version,module_position,position),
  unique(owner_id,request_id)
);
create index media_pending_time on app_private.media_uploads(created_at) where state='reserved';
alter table app_private.media_attestation enable row level security;
alter table app_private.media_uploads enable row level security;
revoke all on app_private.media_attestation,app_private.media_uploads from public,anon,authenticated;

create function app_private.media_mime(extension text) returns text language sql immutable set search_path='' as $$
  select case $1 when 'pdf' then 'application/pdf'
    when 'xlsx' then 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    when 'docx' then 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    when 'pptx' then 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    when 'csv' then 'text/csv' when 'txt' then 'text/plain' when 'zip' then 'application/zip'
    when 'png' then 'image/png' when 'jpg' then 'image/jpeg' when 'jpeg' then 'image/jpeg'
    when 'webp' then 'image/webp' when 'mp3' then 'audio/mpeg' when 'mp4' then 'video/mp4' else null end
$$;

create function public.admin_media_storage(object_name text,operation text) returns boolean language sql stable security definer set search_path='' as $$
  select app_private.admin_can('media') and case $2
    when 'read' then exists(select 1 from public.materials m where m.object_key=$1)
    when 'insert' then exists(select 1 from app_private.media_uploads u where u.object_key=$1 and u.owner_id=auth.uid() and u.state='reserved' and u.created_at>statement_timestamp()-interval '30 minutes')
    when 'delete' then exists(select 1 from app_private.media_uploads u where u.object_key=$1 and u.owner_id=auth.uid() and u.state='reserved' and u.created_at<=statement_timestamp()-interval '30 minutes')
      and not exists(select 1 from public.materials where object_key=$1)
    else false end
$$;
create policy admin_material_select on storage.objects for select to authenticated
  using(bucket_id='kursavio-private-materials' and (public.admin_media_storage(name,'read') or public.admin_media_storage(name,'delete') or public.admin_media_storage(name,'insert')));
create policy admin_material_insert on storage.objects for insert to authenticated
  with check(bucket_id='kursavio-private-materials' and public.admin_media_storage(name,'insert'));
create policy admin_material_delete on storage.objects for delete to authenticated
  using(bucket_id='kursavio-private-materials' and public.admin_media_storage(name,'delete'));

create function public.admin_media(section text,filters jsonb default '{}') returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; term text:=left(trim(coalesce(filters->>'q','')),120); take integer:=least(60,greatest(1,coalesce((filters->>'size')::integer,25)));
  page_no integer:=least(10000,greatest(1,coalesce((filters->>'page')::integer,1))); target uuid;
begin
  perform app_private.admin_need('media');
  case section
  when 'list' then
    with filtered as materialized (
      select m.id,m.course_id,m.version,m.lesson_position,m.module_position,m.kind,m.display_name,m.description,m.file_version,m.content_type,m.byte_size,
        m.published,l.outline_title,v.title course_title,coalesce(u.state,'imported') as state
      from public.materials m join public.lessons l on (l.course_id,l.version,l.module_position,l.position)=(m.course_id,m.version,m.module_position,m.lesson_position)
        join public.course_versions v on (v.course_id,v.version)=(m.course_id,m.version) left join app_private.media_uploads u on u.id=m.id
      where (term='' or strpos(lower(concat_ws(' ',m.display_name,m.course_id,v.title,l.outline_title)),lower(term))>0)
        and (nullif(filters->>'course','') is null or m.course_id=filters->>'course')
        and (nullif(filters->>'kind','') is null or m.kind=filters->>'kind')
    ), shown as (select * from filtered order by course_title,display_name,id offset((page_no-1)*take) limit take)
    select app_private.admin_page((select jsonb_agg(to_jsonb(shown)) from shown),(select count(*) from filtered),page_no,take)
      ||jsonb_build_object('bytes',(select sum(m.byte_size) from public.materials m where m.byte_size is not null),
        'unknown',(select count(*) from public.materials where byte_size is null),
        'abandoned',(select count(*) from app_private.media_uploads m where m.owner_id=auth.uid() and m.state='reserved' and m.created_at<statement_timestamp()-interval '30 minutes'))
      into result;
  when 'file' then
    target:=(filters->>'id')::uuid;
    select jsonb_build_object('key',m.object_key,'type',m.content_type,'size',m.byte_size,'label',m.display_name,'published',m.published,'id',m.id)
    into result from public.materials m where m.id=target;
  when 'pending' then
    select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'key',p.object_key,'created_at',p.created_at)),'[]')
    into result from (select * from app_private.media_uploads u where u.owner_id=auth.uid() and u.state='reserved'
      and u.created_at<statement_timestamp()-interval '30 minutes' order by created_at limit 30) p;
  else raise exception 'admin_invalid_section';
  end case;
  return result;
end
$$;

create function public.admin_media_update(operation text,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u app_private.media_uploads; target uuid:=(nullif(payload->>'id',''))::uuid; nonce uuid; course_key text:=payload->>'course'; edition text:=payload->>'version';
  ext text:=lower(payload->>'extension'); mime text:=app_private.media_mime(ext); bytes integer:=(payload->>'bytes')::integer;
  secret text; proof text; hashed text:=payload->>'proof'; object storage.objects; file_kind text; m public.materials;
begin
  if payload is null or jsonb_typeof(payload)<>'object' or octet_length(payload::text)>9000 then raise exception 'admin_invalid_data'; end if;
  perform app_private.admin_need('media');
  if operation='reserve' then
    if not exists(select 1 from app_private.media_attestation) then raise exception 'admin_media_unconfigured'; end if;
    nonce:=(payload->>'request')::uuid;
    if nonce is null or mime is null or bytes is null or bytes not between 1 and 26214400 then raise exception 'admin_invalid_data'; end if;
    perform pg_advisory_xact_lock(hashtextextended('admin-media:'||auth.uid()::text,0));
    select * into u from app_private.media_uploads x where x.owner_id=auth.uid() and x.request_id=nonce;
    if found then
      if (u.course_id,u.version,u.module_position,u.lesson_position,u.byte_size,u.extension,u.file_name,u.file_version,u.description) is distinct from
        (course_key,edition,(payload->>'module')::integer,(payload->>'lesson')::integer,bytes,ext,payload->>'name',payload->>'file_version',coalesce(payload->>'description',''))
        then raise exception 'admin_conflict' using errcode='PT409'; end if;
      if u.state='reserved' and u.created_at<statement_timestamp()-interval '30 minutes' then raise exception 'admin_upload_expired'; end if;
      return jsonb_build_object('id',u.id,'key',u.object_key,'state',u.state);
    end if;
    if (select count(*) from app_private.media_uploads r where r.owner_id=auth.uid() and r.created_at>statement_timestamp()-interval '30 minutes')>=25
      then raise exception 'admin_rate_limited'; end if;
    target:=gen_random_uuid();
    insert into app_private.media_uploads(id,owner_id,request_id,course_id,version,module_position,lesson_position,file_name,description,extension,expected_mime,byte_size,file_version,object_key)
      values(target,auth.uid(),nonce,course_key,edition,(payload->>'module')::integer,(payload->>'lesson')::integer,payload->>'name',coalesce(payload->>'description',''),
        ext,mime,bytes,payload->>'file_version','admin/'||auth.uid()||'/'||target||'.'||ext)
      returning * into u;
  elsif operation in ('finish','discard') then
    select * into u from app_private.media_uploads r where r.id=target and r.owner_id=auth.uid() for update;
    if not found then raise exception 'admin_missing'; end if;
    if u.state='ready' and operation='finish' then return jsonb_build_object('id',u.id,'state',u.state); end if;
    if u.state<>'reserved' then raise exception 'admin_immutable'; end if;
    if operation='discard' then
      if exists(select 1 from storage.objects o where o.bucket_id='kursavio-private-materials' and o.name=u.object_key) then raise exception 'admin_cleanup_pending'; end if;
      delete from app_private.media_uploads where id=target;
      return jsonb_build_object('id',target,'state','removed');
    end if;
    select k.hmac_key into secret from app_private.media_attestation k where k.singleton;
    proof:=encode(extensions.hmac(convert_to(concat_ws('|',u.id,u.owner_id,u.object_key,u.byte_size,u.expected_mime),'UTF8'),decode(secret,'hex'),'sha256'),'hex');
    if u.created_at<=statement_timestamp()-interval '30 minutes' or proof is null or hashed is null or hashed<>proof then raise exception 'admin_upload_unverified' using errcode='42501'; end if;
    select * into object from storage.objects o where o.bucket_id='kursavio-private-materials' and o.name=u.object_key;
    if not found or (object.metadata->>'size')::bigint is distinct from u.byte_size::bigint or object.metadata->>'mimetype' is distinct from u.expected_mime
      then raise exception 'admin_upload_unverified'; end if;
    file_kind:=case u.extension when 'pdf' then 'pdf' when 'mp3' then 'audio' when 'mp4' then 'video' when 'xlsx' then 'exercise' else 'attachment' end;
    insert into public.materials(id,course_id,version,module_position,lesson_position,kind,object_key,published,display_name,description,file_version,content_type,byte_size)
      values(u.id,u.course_id,u.version,u.module_position,u.lesson_position,file_kind,u.object_key,false,u.file_name,u.description,u.file_version,u.expected_mime,u.byte_size);
    update app_private.media_uploads set state='ready',validated_at=clock_timestamp() where id=target returning * into u;
    perform app_private.admin_audit_event('material_uploaded',target::text,jsonb_build_object('course',u.course_id,'bytes',u.byte_size,'type',u.expected_mime));
  elsif operation in ('publish','retire') then
    perform app_private.admin_need('publish');
    select * into m from public.materials f where f.id=target for update;
    if not found then raise exception 'admin_missing'; end if;
    if m.published is distinct from (payload->>'expected')::boolean then raise exception 'admin_conflict' using errcode='PT409'; end if;
    if operation='retire' and m.published and exists(select 1 from public.courses c join public.lessons l on (l.course_id,l.version)=(c.id,c.current_version)
      where (l.course_id,l.version,l.module_position,l.position)=(m.course_id,m.version,m.module_position,m.lesson_position)
      and c.status='published' and l.lms_published) then raise exception 'admin_material_in_use'; end if;
    if operation='publish' and not exists(select 1 from storage.objects o where o.bucket_id='kursavio-private-materials' and o.name=m.object_key) then raise exception 'admin_missing'; end if;
    update public.materials set published=(operation='publish') where id=target;
    update app_private.media_uploads set state=case when operation='publish' then 'ready' else 'retired' end where id=target;
    perform app_private.admin_audit_event('material_'||operation,target::text,jsonb_build_object('course',m.course_id));
    return jsonb_build_object('id',target,'state',operation);
  else raise exception 'admin_invalid_operation';
  end if;
  return jsonb_build_object('id',u.id,'key',u.object_key,'state',u.state);
end
$$;

revoke all on function app_private.media_mime(text),public.admin_media_storage(text,text),public.admin_media(text,jsonb),public.admin_media_update(text,jsonb) from public,anon,authenticated;
grant execute on function public.admin_media_storage(text,text),public.admin_media(text,jsonb),public.admin_media_update(text,jsonb) to authenticated;
