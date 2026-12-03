insert into storage.buckets(id,name,public) values('kursavio-studio-inbox','kursavio-studio-inbox',false);
create table app_private.studio_workers (
  user_id uuid primary key references auth.users on delete cascade,
  enabled boolean not null default true,
  last_seen timestamptz
);
create table app_private.studio_jobs (
  id uuid primary key default gen_random_uuid(),owner_id uuid references auth.users on delete set null,
  kind text not null check(kind in ('import','handbook')),state text not null check(state in ('receiving','review','queued','running','done','failed','cancelled')),
  course_id text,version text,source_version text,course_slug text,package_id uuid,
  digest text check(digest~'^[a-f0-9]{64}$'),expected integer,archive_bytes integer check(archive_bytes between 1 and 41943040),
  report jsonb not null default '{}' check(jsonb_typeof(report)='object' and octet_length(report::text)<=100000),
  snapshot jsonb check(octet_length(snapshot::text)<=8388608),
  template text check(template in ('violet','emerald','navy')),
  lease uuid,worker uuid references auth.users on delete set null,lease_until timestamptz,attempts smallint not null default 0,
  error text check(length(error)<=800),created_at timestamptz not null default now(),changed_at timestamptz not null default now(),
  output uuid,check((kind='import' and archive_bytes is not null) or (kind='handbook' and snapshot is not null)),
  check(state<>'running' or (lease is not null and lease_until is not null and worker is not null)),
  unique(owner_id,kind,digest)
);
create unique index studio_one_import_target on app_private.studio_jobs(course_id,version) where kind='import' and state in ('queued','running','done');
create index studio_dispatch on app_private.studio_jobs(state,created_at) where state in ('queued','running');
create index studio_job_owner on app_private.studio_jobs(owner_id,changed_at desc);
create index studio_handbook_release on app_private.studio_jobs(course_id,version,changed_at desc) where kind='handbook';
create table app_private.studio_assets (
  job uuid not null references app_private.studio_jobs,
  code text not null check(code ~ '^[a-z0-9][a-z0-9-]{0,80}$'), id uuid not null default gen_random_uuid(),
  key text not null unique, mime text not null, extension text not null,
  bytes integer not null check(bytes between 1 and 26214400),
  digest text not null check(digest~'^[a-f0-9]{64}$'),verified boolean not null default false,
  primary key(job,code),unique(id)
);
create table app_private.studio_material_rights (
  material uuid primary key references public.materials on delete cascade,
  author text,license text,source_code text,sha256 text not null check(sha256~'^[a-f0-9]{64}$')
);
do $$ declare t text;
begin
  foreach t in array array['studio_workers','studio_jobs','studio_assets','studio_material_rights'] loop
    execute format('alter table app_private.%I enable row level security',t);
    execute format('revoke all on app_private.%I from public,anon,authenticated',t);
  end loop;
end $$;

create function app_private.is_studio_worker() returns boolean language sql stable set search_path='' as $$
  select app_private.assessment_user() is not null and exists(select 1 from app_private.studio_workers where user_id=auth.uid() and enabled)
$$;

create function public.studio_storage(bucket text,object_key text,operation text) returns boolean language sql stable security definer set search_path='' as $$
  select case when $1='kursavio-studio-inbox' then exists(
    select 1 from app_private.studio_jobs j where j.kind='import' and j.owner_id::text||'/'||j.id::text||'.zip'=$2
      and (($3='insert' and j.owner_id=auth.uid() and app_private.admin_can('author') and j.state='receiving' and j.created_at>statement_timestamp()-interval '30 minutes')
      or ($3='read' and ((j.owner_id=auth.uid() and app_private.admin_can('author'))
        or (app_private.is_studio_worker() and j.worker=auth.uid() and j.state='running' and j.lease_until>statement_timestamp())))
      or ($3='delete' and app_private.is_studio_worker() and j.state in ('done','cancelled') and j.changed_at<statement_timestamp()-interval '1 hour')))
  when $1='kursavio-private-materials' then exists(
    select 1 from app_private.studio_assets a join app_private.studio_jobs j on j.id=a.job where a.key=$2 and app_private.is_studio_worker()
    and ((j.worker=auth.uid() and j.state='running' and j.lease_until>statement_timestamp() and $3 in ('insert','read'))
      or ($3 in ('read','delete') and j.state in ('cancelled','failed') and j.changed_at<statement_timestamp()-interval '24 hours'
        and not exists(select 1 from public.materials m where m.object_key=a.key))))
  else false end
$$;
create policy studio_inbox_insert on storage.objects for insert to authenticated with check(bucket_id='kursavio-studio-inbox' and public.studio_storage(bucket_id,name,'insert'));
create policy studio_inbox_read on storage.objects for select to authenticated using(bucket_id='kursavio-studio-inbox' and public.studio_storage(bucket_id,name,'read'));
create policy studio_inbox_expired on storage.objects for delete to authenticated using(bucket_id='kursavio-studio-inbox' and public.studio_storage(bucket_id,name,'delete'));
create policy studio_asset_insert on storage.objects for insert to authenticated with check(bucket_id='kursavio-private-materials' and public.studio_storage(bucket_id,name,'insert'));
create policy studio_asset_read on storage.objects for select to authenticated using(bucket_id='kursavio-private-materials' and public.studio_storage(bucket_id,name,'read'));
create policy studio_asset_gc on storage.objects for delete to authenticated using(bucket_id='kursavio-private-materials' and public.studio_storage(bucket_id,name,'delete'));

create function app_private.studio_book_snapshot(target text,edition text) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('id',v.course_id,'title',v.title,'version',v.version,'revision',v.studio_revision,'fields',v.catalog_fields,
    'sources',coalesce((select jsonb_agg(to_jsonb(s) order by s.code) from app_private.studio_sources s where (s.course_id,s.version)=($1,$2)),'[]'),
    'modules',coalesce((select jsonb_agg(jsonb_build_object('title',m.outline_title,'lessons',chapter.lessons)
      order by coalesce(m.studio_order,m.position),m.position)
      from public.modules m cross join lateral (
        select jsonb_agg(jsonb_build_object('title',l.outline_title,'slug',l.lms_slug,'body',b.lms_content,
          'resources',coalesce((select jsonb_agg(to_jsonb(resource)) from (select f.display_name as title,f.description from public.materials f
            where (f.course_id,f.version,f.module_position,f.lesson_position)=(l.course_id,l.version,l.module_position,l.position)
              and f.kind='exercise' and nullif(f.description,'') is not null and length(f.display_name)<=220 and length(f.description)<=2000 order by f.id limit 12) resource),'[]'),
          'images',coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'key',f.object_key,'mime',f.content_type,'bytes',f.byte_size)) from public.materials f
             where (f.course_id,f.version,f.module_position,f.lesson_position)=(l.course_id,l.version,l.module_position,l.position) and f.content_type in ('image/png','image/jpeg','image/webp')),'[]'))
          order by coalesce(l.studio_order,l.position),l.position) as lessons
        from public.lessons l join public.lesson_bodies b using(course_id,version,module_position,position)
        where (l.course_id,l.version,l.module_position)=(m.course_id,m.version,m.position) and b.lms_content is not null
      ) chapter where (m.course_id,m.version)=($1,$2) and chapter.lessons is not null),'[]'))
  from public.course_versions v where (v.course_id,v.version)=($1,$2)
$$;

create function public.studio_jobs_read(filters jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare target uuid:=nullif(filters->>'id','')::uuid; result jsonb;
begin
  perform app_private.admin_need('author');
  with allowed as (
    select j.id,j.kind,j.state,j.course_id,j.version,j.package_id,j.digest,j.expected,j.report,j.template,j.error,j.attempts,j.output,j.created_at,j.changed_at,
      case when j.kind='handbook' then exists(select 1 from public.course_versions v where (v.course_id,v.version)=(j.course_id,j.version) and v.studio_revision is distinct from j.expected) end stale
    from app_private.studio_jobs j
    where (j.owner_id=auth.uid() or (j.kind='handbook' and filters ? 'course'))
      and (target is null or j.id=target) and (nullif(filters->>'course','') is null or j.course_id=filters->>'course')
      and (nullif(filters->>'version','') is null or j.version=filters->>'version')
      and (nullif(filters->>'kind','') is null or j.kind=filters->>'kind')
    order by changed_at desc,id limit 40
  )
  select jsonb_build_object('jobs',coalesce((select jsonb_agg(to_jsonb(a) order by a.changed_at desc,a.id) from allowed a),'[]'),
    'worker',exists(select 1 from app_private.studio_workers w join auth.users u on u.id=w.user_id where w.enabled and u.email_confirmed_at is not null and w.last_seen>statement_timestamp()-interval '90 seconds')) into result;
  return result;
end $$;

create function public.studio_jobs_write(operation text,payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare j app_private.studio_jobs; c public.courses; snap jsonb; info jsonb:=payload->'report';
  target text:=payload->>'course'; edition_value text:=payload->>'version'; current_number integer;
  request uuid:=nullif(payload->>'job','')::uuid; file_key text; label text; mode text; found_object storage.objects;
begin
  perform app_private.admin_need(case when operation in ('enqueue','retry_import') then 'publish' else 'author' end,operation in ('enqueue','retry_import'));
  if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>112000 then raise exception 'admin_invalid_data'; end if;
  if operation in ('allocate','handbook') then
    perform pg_advisory_xact_lock(hashtextextended('studio-queue:'||auth.uid()::text,0));
    if (select count(*) from app_private.studio_jobs x where x.owner_id=auth.uid() and x.state in ('receiving','review','queued','running'))>=16 then raise exception 'admin_rate_limited'; end if;
    if (select count(*) from app_private.studio_jobs x where x.owner_id=auth.uid() and x.created_at>statement_timestamp()-interval '10 minutes')>=25 then raise exception 'admin_rate_limited'; end if;
  end if;
  if operation='allocate' then
    target:=info->>'courseId';edition_value:=info->>'version';
    if target !~ '^SN-[0-9]{3,15}$' or edition_value !~ '^[0-9]{1,6}\.[0-9]{1,6}\.[0-9]{1,6}$' or coalesce(info->>'slug','') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then raise exception 'admin_invalid_data'; end if;
    select * into c from public.courses where id=target;
    select v.studio_revision into current_number from public.course_versions v where (v.course_id,v.version)=(target,edition_value);
    mode:=case when c.id is null then 'new' when current_number is null then 'new_version' else 'update_draft' end;
    info:=info||jsonb_build_object('mode',mode,'existing',c.id is not null,'base',c.current_version,'expected',current_number);
    if c.id is not null and c.slug is distinct from info->>'slug' then info:=info||'{"blocking":"Identyfikator i slug istniejącej oferty nie pasują do paczki."}'; end if;
    if c.id is null and exists(select 1 from public.courses where slug=info->>'slug') then info:=info||'{"blocking":"Adres istnieje w katalogu pod innym identyfikatorem."}'; end if;
    if c.status='published' and c.current_version=edition_value then info:=info||'{"blocking":"Opublikowanego wydania nie można aktualizować. Zmień wersję docelową."}'; end if;
    if nullif(info->>'sourceVersion','') is not null and (c.current_version is distinct from info->>'sourceVersion') and current_number is null then
      info:=info||'{"blocking":"Wersja źródłowa nie odpowiada bieżącej ofercie."}'; end if;
    if current_number is not null and exists(select 1 from app_private.assessments a where (a.course_id,a.course_version)=(target,edition_value)) then
      info:=info||'{"blocking":"Szkic ma już konfiguracje egzaminów. Import przygotuj jako kolejne wydanie."}'; end if;
    select * into j from app_private.studio_jobs x where owner_id=auth.uid() and kind='import' and x.digest=info->>'digest';
    if not found then
      insert into app_private.studio_jobs(owner_id,kind,state,course_id,version,source_version,course_slug,package_id,digest,expected,archive_bytes,report)
        values(auth.uid(),'import','receiving',target,edition_value,c.current_version,info->>'slug',(info->>'packageId')::uuid,info->>'digest',current_number,(payload->>'size')::integer,info)
        returning * into j;
    end if;
  elsif operation='handbook' then
    perform app_private.studio_lock_draft(target,edition_value);
    if not exists(select 1 from app_private.studio_workers where enabled and last_seen>statement_timestamp()-interval '90 seconds') then raise exception 'studio_worker_unavailable'; end if;
    snap:=app_private.studio_book_snapshot(target,edition_value);
    if snap is null or jsonb_array_length(snap->'modules')=0 then raise exception 'studio_empty_handbook'; end if;
    label:=payload->>'template';
    if coalesce(label,'') not in ('violet','emerald','navy') then raise exception 'admin_invalid_data'; end if;
    current_number:=(snap->>'revision')::integer;
    if current_number is distinct from (payload->>'revision')::integer then raise exception 'admin_conflict' using errcode='PT409'; end if;
    insert into app_private.studio_jobs(owner_id,kind,state,course_id,version,expected,snapshot,template,report)
      values(auth.uid(),'handbook','queued',target,edition_value,current_number,snap,label,jsonb_build_object('title',snap->>'title',
        'includeSolutions',coalesce((payload->>'solutions')::boolean,true)))
      returning * into j;
    perform app_private.admin_audit_event('studio_handbook_queued',target,jsonb_build_object('job',j.id,'version',edition_value,'revision',current_number));
  else
    select * into j from app_private.studio_jobs where id=request and owner_id=auth.uid() for update;
    if not found then raise exception 'admin_missing'; end if;
    file_key:=j.owner_id::text||'/'||j.id::text||'.zip';
    case operation
    when 'dry_run' then
      if j.kind<>'import' then raise exception 'admin_invalid_operation'; end if;
      if j.state='receiving' then
        select * into found_object from storage.objects where bucket_id='kursavio-studio-inbox' and name=file_key;
        if not found or (found_object.metadata->>'size')::integer is distinct from j.archive_bytes then raise exception 'studio_missing_archive'; end if;
        update app_private.studio_jobs set state='review',changed_at=clock_timestamp() where id=j.id returning * into j;
      end if;
    when 'enqueue','retry_import' then
      if not exists(select 1 from app_private.studio_workers where enabled and last_seen>statement_timestamp()-interval '90 seconds') then raise exception 'studio_worker_unavailable'; end if;
      if j.kind<>'import' or payload->>'digest' is distinct from j.digest or not coalesce((payload->>'confirmed')::boolean,false)
        or j.report ? 'blocking' or (operation='enqueue' and j.state<>'review') or (operation='retry_import' and j.state<>'failed') then raise exception 'admin_review_required'; end if;
      update app_private.studio_jobs set state='queued',error=null,attempts=case when operation in ('retry_import','retry_book') then 0 else attempts end,changed_at=clock_timestamp(),lease=null,lease_until=null where id=j.id returning * into j;
      perform app_private.admin_audit_event('studio_import_queued',j.course_id,jsonb_build_object('job',j.id,'version',j.version,'package',j.package_id));
    when 'retry_book' then
      if not exists(select 1 from app_private.studio_workers where enabled and last_seen>statement_timestamp()-interval '90 seconds') then raise exception 'studio_worker_unavailable'; end if;
      if j.kind<>'handbook' or j.state<>'failed' then raise exception 'admin_invalid_operation'; end if;
      update app_private.studio_jobs set state='queued',error=null,attempts=case when operation in ('retry_import','retry_book') then 0 else attempts end,changed_at=clock_timestamp(),lease=null,lease_until=null where id=j.id returning * into j;
    when 'cancel' then
      if j.state not in ('receiving','review','queued','failed') then raise exception 'admin_immutable'; end if;
      update app_private.studio_jobs set state='cancelled',changed_at=clock_timestamp() where id=j.id returning * into j;
      perform app_private.admin_audit_event('studio_job_cancelled',j.course_id,jsonb_build_object('job',j.id));
    else raise exception 'admin_invalid_operation';
    end case;
  end if;
  return jsonb_build_object('id',j.id,'state',j.state,'report',j.report,'key',
    case when j.kind='import' then j.owner_id::text||'/'||j.id::text||'.zip' end);
end $$;

create function app_private.studio_worker_asset(job_id uuid,asset_code text,ext text,wanted_size integer,wanted_hash text) returns app_private.studio_assets
language plpgsql set search_path='' as $$
declare a app_private.studio_assets; new_id uuid:=gen_random_uuid(); object_type text:=app_private.media_mime(ext);
begin
  if object_type is null then raise exception 'admin_invalid_data'; end if;
  insert into app_private.studio_assets(job,code,id,key,mime,extension,bytes,digest)
    values(job_id,asset_code,new_id,'studio/'||job_id||'/'||new_id||'.'||ext,object_type,ext,wanted_size,wanted_hash)
    on conflict(job,code) do nothing;
  select * into a from app_private.studio_assets x where (x.job,x.code)=(job_id,asset_code);
  if (a.mime,a.bytes,a.digest) is distinct from (object_type,wanted_size,wanted_hash) then raise exception 'studio_stale_package'; end if;
  return a;
end $$;

create function app_private.studio_check_asset(a app_private.studio_assets,provided text) returns boolean language sql stable set search_path='' as $$
  select exists(
    select 1 from app_private.media_attestation k join storage.objects o on o.bucket_id='kursavio-private-materials' and o.name=a.key
    where k.singleton and (o.metadata->>'size')::bigint=a.bytes and o.metadata->>'mimetype'=a.mime
      and encode(extensions.hmac(convert_to(concat_ws('|',a.job,a.id,a.key,a.bytes,a.mime,a.digest),'UTF8'),
        decode(k.hmac_key,'hex'),'sha256'),'hex')=provided)
$$;

create function app_private.studio_install_book(j app_private.studio_jobs,a app_private.studio_assets) returns uuid
language plpgsql set search_path='' as $$
declare l public.lessons;
begin
  perform app_private.studio_lock_draft(j.course_id,j.version);
  select * into l from public.lessons where (course_id,version)=(j.course_id,j.version) and lms_slug is not null
    order by module_position,position limit 1;
  if not found or a.mime<>'application/pdf' then raise exception 'studio_empty_handbook'; end if;
  insert into public.materials(id,course_id,version,module_position,lesson_position,kind,object_key,published,display_name,description,file_version,content_type,byte_size)
    values(a.id,j.course_id,j.version,l.module_position,l.position,'pdf',a.key,false,'Podręcznik · wydanie '||j.version,
     'Publikacja redakcyjna z rewizji '||j.expected||'.',j.version,a.mime,a.bytes) on conflict(id) do nothing;
  return a.id;
end $$;

revoke all on function app_private.is_studio_worker(),public.studio_storage(text,text,text),app_private.studio_book_snapshot(text,text),
  public.studio_jobs_read(jsonb),public.studio_jobs_write(text,jsonb),app_private.studio_worker_asset(uuid,text,text,integer,text),
  app_private.studio_check_asset(app_private.studio_assets,text),app_private.studio_install_book(app_private.studio_jobs,app_private.studio_assets)
from public,anon,authenticated;
grant execute on function public.studio_storage(text,text,text),public.studio_jobs_read(jsonb),public.studio_jobs_write(text,jsonb) to authenticated;
