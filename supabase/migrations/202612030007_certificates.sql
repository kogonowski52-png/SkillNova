create table app_private.certificate_templates (
  id text primary key,
  variant text not null check(variant in ('course','path')),
  edition integer not null check(edition>0), unique(variant,edition)
);
insert into app_private.certificate_templates values ('course-v1','course',1),('path-v1','path',1);
create table app_private.certificate_issuers (
  id text primary key,
  public_name text not null check(length(public_name) between 2 and 120),
  details text not null check(length(details) between 5 and 250),
  verification_origin text not null check(verification_origin ~ '^https://[a-zA-Z0-9.-]+(:[0-9]{1,5})?$'
    or (test_only and verification_origin ~ '^http://(127\.0\.0\.1|localhost)(:[0-9]{1,5})?$')),
  approved_at timestamptz not null,
  active boolean not null default false,
  test_only boolean not null default false
);
create unique index certificate_active_issuer on app_private.certificate_issuers(active) where active;
create table app_private.certificate_programs (
  course_id text not null,
  course_version text not null,
  template_id text not null references app_private.certificate_templates,
  competencies text[] not null check(cardinality(competencies) between 1 and 5),
  estimated_minutes integer check(estimated_minutes between 1 and 30000),
  primary key(course_id,course_version),
  foreign key(course_id,course_version) references public.course_versions(course_id,version)
);
create table app_private.certificate_counters (issued_year integer primary key, last_value integer not null check(last_value>0));
create table app_private.certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  course_id text not null,
  course_version text not null,
  attempt_id uuid not null references app_private.exam_attempts on delete cascade,
  template_id text not null references app_private.certificate_templates,
  issuer_id text not null references app_private.certificate_issuers,
  serial text not null unique check(serial ~ '^KV-[0-9]{4}-[0-9]{6,}$'),
  public_token uuid not null unique default gen_random_uuid(),
  issued_at timestamptz not null,
  first_name text not null check(length(first_name) between 1 and 80),
  last_name text not null check(length(last_name) between 1 and 100),
  snapshot jsonb not null check(jsonb_typeof(snapshot)='object'),
  supersedes uuid references app_private.certificates,
  revoked_at timestamptz,
  foreign key(course_id,course_version) references app_private.certificate_programs(course_id,course_version)
);
create unique index certificate_one_current on app_private.certificates(user_id,course_id,course_version) where revoked_at is null;
create index certificate_owner on app_private.certificates(user_id,issued_at desc);
create table app_private.certificate_changes (
  id uuid primary key default gen_random_uuid(),
  certificate_id uuid not null references app_private.certificates on delete cascade,
  desired_first text not null check(length(desired_first) between 1 and 80),
  desired_last text not null check(length(desired_last) between 1 and 100),
  reason text not null check(length(reason) between 10 and 1500),
  state text not null default 'pending' check(state in ('pending','accepted','declined')),
  requested_at timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index certificate_pending_change on app_private.certificate_changes(certificate_id) where state='pending';
create table app_private.certificate_lookup_limits (
  certificate_id uuid primary key references app_private.certificates on delete cascade,
  window_start timestamptz not null,
  attempts integer not null check(attempts between 1 and 5)
);
do $$ declare t text; begin
  foreach t in array array['certificate_templates','certificate_issuers','certificate_programs','certificate_counters','certificates',
    'certificate_changes','certificate_lookup_limits'] loop
    execute format('alter table app_private.%I enable row level security',t);
    execute format('revoke all on app_private.%I from public,anon,authenticated',t);
  end loop;
end $$;

create function app_private.certificate_serial(moment timestamptz) returns text
language plpgsql security definer set search_path='' as $$
declare y integer:=extract(year from moment at time zone 'Europe/Warsaw'); n integer;
begin
  insert into app_private.certificate_counters values(y,1) on conflict(issued_year)
    do update set last_value=app_private.certificate_counters.last_value+1 returning last_value into n;
  return 'KV-'||y::text||'-'||lpad(n::text,greatest(6,length(n::text)),'0');
end
$$;
create function app_private.certificate_name(value text,length_limit integer) returns text
language sql immutable set search_path='' as $$
  select case when length(name) between 1 and length_limit
    and name ~ '^[[:alpha:]][[:alpha:]. ''’\-]*$'
    and name !~ '[[:cntrl:]]' then name end
  from (select btrim(regexp_replace(normalize(value),' +',' ','g')) name) x
$$;
create function app_private.can_issue_certificate(a app_private.exam_attempts, e app_private.assessments) returns boolean
language sql stable security definer set search_path='' as $$
  select a.user_id=app_private.assessment_user() and a.state='passed' and (a.rules->>'kind')='final'
    and (a.rules->>'certificate')::boolean and app_private.lms_can_open(e.course_id)
    and exists(select 1 from public.courses c where (c.id,c.current_version)=(e.course_id,e.course_version))
    and app_private.course_lessons_complete(a.user_id,e.course_id,e.course_version)
    and app_private.required_quizzes_passed(a.user_id,e.course_id,e.course_version)
    and exists(select 1 from app_private.certificate_programs p join app_private.certificate_templates t on t.id=p.template_id
      where (p.course_id,p.course_version)=(e.course_id,e.course_version) and t.variant='course')
    and exists(select 1 from app_private.certificate_issuers where active and approved_at<=statement_timestamp())
$$;
create function public.certificate_status(attempt uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('eligible',app_private.can_issue_certificate(a,e),
    'existing',(select c.id from app_private.certificates c where
      (c.user_id,c.course_id,c.course_version)=(a.user_id,e.course_id,e.course_version)
      order by c.issued_at desc limit 1))
  from app_private.exam_attempts a join app_private.assessments e on e.id=a.assessment_id
  where a.id=attempt and a.user_id=app_private.assessment_user() and (a.rules->>'certificate')::boolean
$$;
create function public.certificate_claim(attempt uuid,given text,family text,confirmed boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare a app_private.exam_attempts; e app_private.assessments; p app_private.certificate_programs; i app_private.certificate_issuers;
  w uuid:=app_private.assessment_user(); n1 text; n2 text; output uuid; now_at timestamptz:=clock_timestamp();
begin
  if w is null or confirmed is distinct from true then raise exception 'name_confirmation_required' using errcode='42501'; end if;
  n1:=app_private.certificate_name(given,80); n2:=app_private.certificate_name(family,100);
  if n1 is null or n2 is null then raise exception 'name_invalid' using errcode='22023'; end if;
  select * into a from app_private.exam_attempts x where x.id=attempt and x.user_id=w;
  if not found or a.state<>'passed' then raise exception 'requirements_missing' using errcode='42501'; end if;
  select * into e from app_private.assessments x where x.id=a.assessment_id;
  perform pg_advisory_xact_lock(hashtextextended('cert:'||w::text||':'||e.course_id||':'||e.course_version,0));
  select c.id into output from app_private.certificates c where (c.user_id,c.course_id,c.course_version)=(w,e.course_id,e.course_version)
    order by c.issued_at desc limit 1;
  if found then return output; end if;
  if not app_private.can_issue_certificate(a,e) then raise exception 'requirements_missing' using errcode='42501'; end if;
  select * into p from app_private.certificate_programs x where (x.course_id,x.course_version)=(e.course_id,e.course_version);
  select * into i from app_private.certificate_issuers x where x.active and x.approved_at<=now_at for share;
  if not found then raise exception 'issuer_unavailable'; end if;
  insert into app_private.certificates(user_id,course_id,course_version,attempt_id,template_id,issuer_id,serial,issued_at,first_name,last_name,snapshot)
  values(w,e.course_id,e.course_version,a.id,p.template_id,i.id,app_private.certificate_serial(now_at),now_at,n1,n2,
    jsonb_build_object('title',a.rules->>'courseTitle','version',e.course_version,'completed',a.finished_at,
      'competencies',to_jsonb(p.competencies),'estimated',p.estimated_minutes,
      'score',case when (a.rules->>'certificateScore')::boolean then (a.points*100)/a.max_points end,
      'issuer',i.public_name,'issuerDetails',i.details,'origin',i.verification_origin,'example',i.test_only))
    returning id into output;
  return output;
end
$$;
create function app_private.certificate_view(c app_private.certificates) returns jsonb
language sql immutable set search_path='' as $$
  select c.snapshot||jsonb_build_object('id',c.id,'courseId',c.course_id,'serial',c.serial,'token',c.public_token,'issued',c.issued_at,
    'first',c.first_name,'last',c.last_name,'template',c.template_id,'revoked',c.revoked_at)
$$;
create function public.certificate_list() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(app_private.certificate_view(c) order by c.issued_at desc),'[]'::jsonb)
  from app_private.certificates c where c.user_id=app_private.assessment_user()
$$;
create function public.certificate_detail(document uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select app_private.certificate_view(c)||jsonb_build_object('storageKey',c.user_id::text||'/'||c.id::text||'.pdf',
    'pending',exists(select 1 from app_private.certificate_changes r where r.certificate_id=c.id and r.state='pending'))
  from app_private.certificates c where c.id=document and c.user_id=app_private.assessment_user()
$$;
create function public.certificate_object_allowed(object_key text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from app_private.certificates c where c.id::text||'.pdf'=split_part(object_key,'/',2)
    and split_part(object_key,'/',1)=c.user_id::text and c.user_id=app_private.assessment_user()
    and object_key=c.user_id::text||'/'||c.id::text||'.pdf' and c.revoked_at is null)
$$;
create policy certificate_owner_pdf on storage.objects for select to authenticated
  using(bucket_id='kursavio-private-certificates' and public.certificate_object_allowed(name));

create function public.certificate_verify(token uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('serial',c.serial,'title',c.snapshot->>'title','issuer',c.snapshot->>'issuer','issued',c.issued_at,
    'status',case when c.revoked_at is null then 'valid' else 'revoked' end,'example',(c.snapshot->>'example')::boolean)
  from app_private.certificates c where c.public_token=token
$$;
create function public.certificate_check_surname(token uuid,candidate text) returns text
language plpgsql security definer set search_path='' as $$
declare c app_private.certificates; n integer; entered text;
begin
  entered:=app_private.certificate_name(candidate,100);
  if entered is null then return 'unavailable'; end if;
  select * into c from app_private.certificates x where x.public_token=token and x.revoked_at is null;
  if not found then return 'unavailable'; end if;
  insert into app_private.certificate_lookup_limits as quota(certificate_id,window_start,attempts)
    values(c.id,statement_timestamp(),1) on conflict(certificate_id) do update
      set window_start=case when quota.window_start<=statement_timestamp()-interval '10 minutes' then statement_timestamp() else quota.window_start end,
      attempts=case when quota.window_start<=statement_timestamp()-interval '10 minutes' then 1 else quota.attempts+1 end
      where quota.attempts<5 or quota.window_start<=statement_timestamp()-interval '10 minutes'
    returning attempts into n;
  if n is null then return 'limited'; end if;
  return case when app_private.assessment_normalize(c.last_name,'{}')=app_private.assessment_normalize(entered,'{}')
    then 'match' else 'no_match' end;
end
$$;
create function public.certificate_request_change(document uuid,given text,family text,reason text) returns boolean
language plpgsql security definer set search_path='' as $$
declare c app_private.certificates; n1 text; n2 text;
begin
  select * into c from app_private.certificates x where x.id=document and x.user_id=app_private.assessment_user() and x.revoked_at is null;
  n1:=app_private.certificate_name(given,80); n2:=app_private.certificate_name(family,100);
  if c.id is null or n1 is null or n2 is null or reason is null or length(btrim(reason)) not between 10 and 1500
    or (n1,n2)=(c.first_name,c.last_name) then raise exception 'change_invalid' using errcode='22023'; end if;
  insert into app_private.certificate_changes(certificate_id,desired_first,desired_last,reason)
    values(c.id,n1,n2,btrim(reason)) on conflict do nothing;
  return true;
end
$$;
create function public.certificate_admin_queue() returns jsonb
language sql stable security definer set search_path='' as $$
  select case when app_private.has_role(array['admin','superadmin']::public.account_role[]) then coalesce((
    select jsonb_agg(to_jsonb(row_item) order by row_item.requested_at desc)
    from (select r.id,r.certificate_id document,r.desired_first,r.desired_last,r.reason,r.state,r.requested_at,c.serial
      from app_private.certificate_changes r join app_private.certificates c on c.id=r.certificate_id
      order by r.requested_at desc limit 50) row_item
  ),'[]'::jsonb) else '[]'::jsonb end
$$;
create function public.certificate_admin_change(request_id uuid,decision text,reason text) returns boolean
language plpgsql security definer set search_path='' as $$
declare r app_private.certificate_changes; c app_private.certificates; replacement uuid; now_at timestamptz:=clock_timestamp();
begin
  if not app_private.has_role(array['admin','superadmin']::public.account_role[])
    or decision is null or decision not in ('accept','decline') or reason is null or length(btrim(reason)) not between 10 and 1500
    then raise exception 'forbidden' using errcode='42501'; end if;
  select * into r from app_private.certificate_changes x where x.id=request_id for update;
  if not found then raise exception 'not_available' using errcode='42501'; end if;
  if r.state<>'pending' then return r.state=case when decision='accept' then 'accepted' else 'declined' end; end if;
  select * into c from app_private.certificates x where x.id=r.certificate_id for update;
  if decision='accept' then
    if c.revoked_at is not null then raise exception 'not_available' using errcode='42501'; end if;
    update app_private.certificates set revoked_at=now_at where id=c.id;
    insert into app_private.certificates(user_id,course_id,course_version,attempt_id,template_id,issuer_id,serial,issued_at,first_name,last_name,snapshot,supersedes)
      values(c.user_id,c.course_id,c.course_version,c.attempt_id,c.template_id,c.issuer_id,app_private.certificate_serial(now_at),now_at,
        r.desired_first,r.desired_last,c.snapshot,c.id) returning id into replacement;
  end if;
  update app_private.certificate_changes set state=case when decision='accept' then 'accepted' else 'declined' end,
    resolved_at=now_at where id=r.id;
  insert into public.admin_audit(actor_id,subject_id,action,detail) values(auth.uid(),c.user_id,'certificate_change_'||decision,
    jsonb_build_object('document',c.id,'replacement',replacement,'request',r.id,'reason',btrim(reason)));
  return true;
end
$$;
create function public.certificate_admin_revoke(document uuid,reason text) returns boolean
language plpgsql security definer set search_path='' as $$
declare owner uuid;
begin
  if not app_private.has_role(array['admin','superadmin']::public.account_role[])
    or reason is null or length(btrim(reason)) not between 10 and 1500 then raise exception 'forbidden' using errcode='42501'; end if;
  update app_private.certificates c set revoked_at=clock_timestamp() where c.id=document and c.revoked_at is null returning c.user_id into owner;
  if found then
    insert into public.admin_audit(actor_id,subject_id,action,detail) values(auth.uid(),owner,'certificate_revoked',jsonb_build_object('document',document,'reason',btrim(reason)));
    return true;
  end if;
  return exists(select 1 from app_private.certificates c where c.id=document);
end
$$;

alter function public.export_account() rename to export_lms_account;
alter function public.export_lms_account() set schema app_private;
revoke all on function app_private.export_lms_account() from public,anon,authenticated;
create function public.export_account() returns jsonb
language sql stable security definer set search_path='' as $$
  select app_private.export_lms_account()||jsonb_build_object('certificates',public.certificate_list(),
    'certificateRequests',coalesce((select jsonb_agg(to_jsonb(r)) from app_private.certificate_changes r
      join app_private.certificates c on c.id=r.certificate_id where c.user_id=auth.uid()),'[]'::jsonb),
    'assessments',coalesce((select jsonb_agg(to_jsonb(a)-'user_id'||jsonb_build_object('responses',
      coalesce((select jsonb_agg(jsonb_build_object('question',q.prompt,'answer',s.value,'flagged',s.flagged,'saved',s.saved_at) order by q.position)
        from app_private.exam_questions q join app_private.exam_answers s using(attempt_id,position)
        where q.attempt_id=a.id),'[]'::jsonb))) from app_private.exam_attempts a where a.user_id=auth.uid()),'[]'::jsonb))
$$;

revoke all on function app_private.certificate_serial(timestamptz),app_private.certificate_name(text,integer),
  app_private.can_issue_certificate(app_private.exam_attempts,app_private.assessments),app_private.certificate_view(app_private.certificates)
  from public,anon,authenticated;
revoke all on function public.certificate_status(uuid),public.certificate_claim(uuid,text,text,boolean),
  public.certificate_list(),public.certificate_detail(uuid),public.certificate_object_allowed(text),public.certificate_verify(uuid),
  public.certificate_check_surname(uuid,text),public.certificate_request_change(uuid,text,text,text),
  public.certificate_admin_queue(),public.certificate_admin_change(uuid,text,text),public.certificate_admin_revoke(uuid,text),public.export_account()
  from public,anon,authenticated;
grant execute on function public.certificate_status(uuid),public.certificate_claim(uuid,text,text,boolean),
  public.certificate_list(),public.certificate_detail(uuid),public.certificate_object_allowed(text),public.certificate_verify(uuid),
  public.certificate_check_surname(uuid,text),public.certificate_request_change(uuid,text,text,text),
  public.certificate_admin_queue(),public.certificate_admin_change(uuid,text,text),public.certificate_admin_revoke(uuid,text),public.export_account()
  to authenticated;
grant execute on function public.certificate_verify(uuid),public.certificate_check_surname(uuid,text) to anon;
