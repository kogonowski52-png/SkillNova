insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('kursavio-project-packages', 'kursavio-project-packages', false, 12582912, array['application/zip']);

create table app_private.project_packages (
  id uuid primary key default gen_random_uuid(),
  author uuid references auth.users on delete set null,
  course_id text not null, version text not null,
  module_position integer not null, lesson_position integer not null,
  file_name text not null check (file_name ~ '^[a-z0-9][a-z0-9-]{0,87}\.zip$'),
  byte_size integer not null check (byte_size between 22 and 12582912),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  state text not null default 'reserved' check (state in ('reserved', 'validated', 'approved', 'retired')),
  reviewer uuid references auth.users on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (course_id, version, module_position, lesson_position)
    references public.lessons(course_id, version, module_position, position),
  unique (course_id, version, module_position, lesson_position, sha256)
);
alter table app_private.project_packages enable row level security;
revoke all on app_private.project_packages from public, anon, authenticated;

create function app_private.project_strong() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'aal' = 'aal2', false)
$$;

create function app_private.project_key(target uuid) returns text
language sql immutable set search_path = '' as $$
  select 'projects/' || target::text || '.zip'
$$;

create function app_private.project_signature(payload text) returns text
language sql stable set search_path = '' as $$
  select encode(extensions.hmac(convert_to(payload, 'UTF8'), decode(k.hmac_key, 'hex'), 'sha256'), 'hex')
  from app_private.media_attestation k where k.singleton
$$;

create function app_private.project_learner(p app_private.project_packages) returns boolean
language sql stable set search_path = '' as $$
  select p.state = 'approved' and p.reviewer is not null and p.reviewed_at is not null
    and exists (select 1 from public.courses c where c.id=p.course_id and c.status='published')
    and app_private.lms_open_lesson(p.course_id, p.version, p.module_position, p.lesson_position)
$$;

create function public.project_storage_allowed(object_name text, operation text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  p app_private.project_packages;
  capability text := nullif(current_setting('request.headers', true), '')::jsonb->>'x-kursavio-project-access';
  parts text[];
  expires bigint;
  now_seconds bigint := floor(extract(epoch from statement_timestamp()));
begin
  if auth.uid() is null or operation not in ('read', 'insert')
    or object_name !~ '^projects/[0-9a-f-]{36}\.zip$' then return false; end if;
  parts := regexp_match(capability, '^([0-9]{10})\.([0-9a-f]{64})$');
  if parts is null then return false; end if;
  expires := parts[1]::bigint;
  if expires < now_seconds or expires > now_seconds + 60 or
    parts[2] is distinct from app_private.project_signature(
      concat_ws('|', 'project-storage-v1', operation, auth.uid(), object_name, expires))
  then return false; end if;
  select * into p from app_private.project_packages r where r.id=substring(object_name, 10, 36)::uuid;
  if not found then return false; end if;
  if operation = 'insert' then
    return p.state='reserved' and p.author=auth.uid() and app_private.project_strong()
      and app_private.admin_can('media') and p.created_at>statement_timestamp()-interval '30 minutes';
  end if;
  return coalesce(app_private.project_learner(p), false)
    or (app_private.project_strong() and app_private.admin_can('media')
      and (p.state in ('validated', 'approved') or (p.state='reserved' and p.author=auth.uid())));
exception when invalid_text_representation then
  return false;
end
$$;

create policy project_packages_read on storage.objects for select to authenticated
using (bucket_id='kursavio-project-packages' and public.project_storage_allowed(name, 'read'));
create policy project_packages_insert on storage.objects for insert to authenticated
with check (bucket_id='kursavio-project-packages' and public.project_storage_allowed(name, 'insert'));

create function public.project_package_info(target uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id',p.id,'key',app_private.project_key(p.id),
    'name',p.file_name,'bytes',p.byte_size,'digest',p.sha256)
  from app_private.project_packages p
  where p.id=target and (
    app_private.project_learner(p) or (p.state in ('validated','approved')
      and app_private.project_strong() and app_private.admin_can('media'))
  )
$$;

create function public.project_package_list(target text, edition text, section integer default null, item integer default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(records)), '[]'::jsonb)
  from (
    select p.id,p.file_name,p.byte_size,p.sha256,p.state,
      p.module_position,p.lesson_position,coalesce(p.author=auth.uid(),false) as own
    from app_private.project_packages p
    where (p.course_id,p.version)=(target,edition)
      and (section is null or p.module_position=section)
      and (item is null or p.lesson_position=item)
      and (app_private.project_learner(p) or (app_private.project_strong()
        and app_private.admin_can('media') and section is null and item is null))
    order by p.created_at desc, p.id limit 100
  ) records
$$;

create function public.project_package_write(operation text, payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  p app_private.project_packages;
  target uuid := (payload->>'id')::uuid;
  course_key text := payload->>'course';
  edition text := payload->>'version';
  section integer := (payload->>'module')::integer;
  item integer := (payload->>'lesson')::integer;
  file_bytes integer := (payload->>'bytes')::integer;
  filename text := payload->>'name';
  digest text := payload->>'digest';
begin
  perform app_private.admin_need(case when operation in ('approve','retire') then 'publish' else 'media' end, true);
  if operation='reserve' then
    if not exists (select 1 from app_private.media_attestation) then raise exception 'admin_media_unconfigured'; end if;
    perform pg_advisory_xact_lock(hashtextextended('project-package:' || auth.uid()::text,0));
    select * into p from app_private.project_packages r where
      (r.course_id,r.version,r.module_position,r.lesson_position,r.sha256)=(course_key,edition,section,item,digest);
    if found then
      if p.author is distinct from auth.uid() or p.file_name is distinct from filename
        or p.byte_size is distinct from file_bytes or p.state='retired' then raise exception 'admin_conflict'; end if;
      if p.state='reserved' and p.created_at<=statement_timestamp()-interval '30 minutes'
        and not exists(select 1 from storage.objects o where o.bucket_id='kursavio-project-packages'
          and o.name=app_private.project_key(p.id)) then
        update app_private.project_packages set created_at=statement_timestamp() where id=p.id returning * into p;
      end if;
    else
      if (select count(*) from app_private.project_packages r where r.author=auth.uid()
        and r.created_at>statement_timestamp()-interval '30 minutes')>=25 then raise exception 'admin_rate_limited'; end if;
      insert into app_private.project_packages(author,course_id,version,module_position,lesson_position,file_name,byte_size,sha256)
        values(auth.uid(),course_key,edition,section,item,filename,file_bytes,digest) returning * into p;
    end if;
  elsif operation in ('validate','approve','retire') then
    select * into p from app_private.project_packages x where x.id=target for update;
    if not found or p.sha256 is distinct from digest then raise exception 'admin_missing'; end if;
    if operation='validate' then
      if p.author is distinct from auth.uid() or p.state not in ('reserved','validated')
        or payload->>'proof' is null
        or payload->>'proof' is distinct from app_private.project_signature(
          concat_ws('|','project-validated-v1',p.id,p.author,app_private.project_key(p.id),p.byte_size,p.sha256))
        or not exists(select 1 from storage.objects o where o.bucket_id='kursavio-project-packages'
          and o.name=app_private.project_key(p.id) and (o.metadata->>'size')::integer=p.byte_size
          and o.metadata->>'mimetype'='application/zip')
      then raise exception 'admin_upload_unverified'; end if;
      if p.state='validated' then return jsonb_build_object('id',p.id,'state',p.state); end if;
      update app_private.project_packages set state='validated' where id=p.id returning * into p;
    elsif operation='approve' then
      if p.state<>'validated' or p.author is null or p.author=auth.uid()
        or payload->>'reviewed' is distinct from 'true'
      then raise exception 'admin_review_required'; end if;
      update app_private.project_packages set state='approved', reviewer=auth.uid(), reviewed_at=statement_timestamp()
        where id=p.id returning * into p;
    else
      if p.state='retired' then raise exception 'admin_conflict'; end if;
      update app_private.project_packages set state='retired' where id=p.id returning * into p;
    end if;
    perform app_private.admin_audit_event('project_package_'||operation,p.id::text,
      jsonb_build_object('course',p.course_id,'version',p.version,'sha256',p.sha256));
  else raise exception 'admin_invalid_operation';
  end if;
  return jsonb_build_object('id',p.id,'key',app_private.project_key(p.id),'state',p.state);
end
$$;

revoke all on function app_private.project_strong(),app_private.project_key(uuid),app_private.project_signature(text),
  app_private.project_learner(app_private.project_packages),
  public.project_storage_allowed(text,text),public.project_package_info(uuid),
  public.project_package_list(text,text,integer,integer),public.project_package_write(text,jsonb)
from public, anon, authenticated;
grant execute on function public.project_storage_allowed(text,text),public.project_package_info(uuid),
  public.project_package_list(text,text,integer,integer),public.project_package_write(text,jsonb) to authenticated;
