create table app_private.support_cases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  category text not null check(category in ('lesson','technical','account','access','certificate','privacy')),
  title text not null check(length(title) between 5 and 180),
  body text not null check(length(body) between 8 and 4000),
  status text not null default 'new' check(status in ('new','working','waiting','resolved','closed')),
  priority text not null default 'normal' check(priority in ('low','normal','urgent')),
  assignee uuid references auth.users on delete set null,
  source_key text unique,
  revision integer not null default 1,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table app_private.support_messages (
  id bigint generated always as identity primary key,
  case_id uuid not null references app_private.support_cases on delete cascade,
  operator uuid references auth.users on delete set null,
  kind text not null check(kind in ('reply','note','customer','event')),
  body text not null check(length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index support_user_created on app_private.support_cases(user_id,created_at desc);
create index support_queue on app_private.support_cases(status,updated_at desc);
create index support_messages_case on app_private.support_messages(case_id,id desc);
alter table app_private.support_cases enable row level security;
alter table app_private.support_messages enable row level security;
revoke all on app_private.support_cases,app_private.support_messages from public,anon,authenticated;

insert into app_private.support_cases(user_id,category,title,body,source_key,created_at,updated_at)
select f.user_id,'lesson',left('Uwaga do lekcji · '||f.course_id,180),f.body,'lesson:'||f.id,f.created_at,f.created_at from public.lms_feedback f
on conflict(source_key) do nothing;
insert into app_private.support_cases(user_id,category,title,body,source_key,created_at,updated_at,status)
select x.user_id,'privacy','Wniosek dotyczący usunięcia konta','Użytkownik złożył wniosek w ustawieniach konta.','privacy:'||x.id,x.requested_at,x.requested_at,
  case when x.state='pending' then 'new' else 'closed' end from public.account_deletion_requests x on conflict(source_key) do nothing;
insert into app_private.support_cases(user_id,category,title,body,source_key,created_at,updated_at,status)
select c.user_id,'certificate','Korekta certyfikatu · '||c.serial,q.reason,'certificate:'||q.id,q.requested_at,q.requested_at,
  case when q.state='pending' then 'new' else 'resolved' end
from app_private.certificate_changes q join app_private.certificates c on c.id=q.certificate_id on conflict(source_key) do nothing;

create function app_private.support_from_sources() returns trigger
language plpgsql security definer set search_path='' as $$
declare owner_user uuid; serial_no text;
begin
  if tg_table_name='lms_feedback' then
    insert into app_private.support_cases(user_id,category,title,body,source_key)
      values(new.user_id,'lesson','Uwaga do lekcji · '||new.course_id,new.body,'lesson:'||new.id) on conflict(source_key) do nothing;
  elsif tg_table_name='account_deletion_requests' then
    if tg_op='INSERT' then
      insert into app_private.support_cases(user_id,category,title,body,source_key)
        values(new.user_id,'privacy','Wniosek dotyczący usunięcia konta','Użytkownik złożył wniosek w ustawieniach konta.','privacy:'||new.id) on conflict(source_key) do nothing;
    elsif new.state is distinct from old.state then
      update app_private.support_cases set status=case when new.state='pending' then 'new' else 'closed' end,revision=revision+1,updated_at=clock_timestamp()
        where source_key='privacy:'||new.id;
    end if;
  elsif tg_table_name='certificate_changes' then
    if tg_op='INSERT' then
      select c.user_id,c.serial into owner_user,serial_no from app_private.certificates c where c.id=new.certificate_id;
      insert into app_private.support_cases(user_id,category,title,body,source_key)
        values(owner_user,'certificate','Korekta certyfikatu · '||serial_no,new.reason,'certificate:'||new.id) on conflict(source_key) do nothing;
    elsif new.state is distinct from old.state then
      update app_private.support_cases set status=case when new.state='pending' then 'new' else 'resolved' end,revision=revision+1,updated_at=clock_timestamp()
        where source_key='certificate:'||new.id;
    end if;
  end if;
  return new;
end
$$;
create trigger admin_support_lesson after insert on public.lms_feedback for each row execute function app_private.support_from_sources();
create trigger admin_support_privacy after insert or update of state on public.account_deletion_requests for each row execute function app_private.support_from_sources();
create trigger admin_support_certificate after insert or update of state on app_private.certificate_changes for each row execute function app_private.support_from_sources();

create function public.admin_desk(section text, filters jsonb default '{}') returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; term text:=left(trim(coalesce(filters->>'q','')),120); take integer:=least(100,greatest(1,coalesce((filters->>'size')::integer,25)));
  page_no integer:=least(10000,greatest(1,coalesce((filters->>'page')::integer,1))); target uuid;
  start_day date:=coalesce((filters->>'from')::date,(now() at time zone 'Europe/Warsaw')::date-29);
  end_day date:=coalesce((filters->>'to')::date,(now() at time zone 'Europe/Warsaw')::date);
  first_moment timestamptz; end_moment timestamptz;
begin
  perform app_private.admin_need(case
    when section in ('customers','customer') then 'customers' when section in ('support','case','operators') then 'support'
    when section='access' then 'access' when section in ('certificates','document') then 'certificates'
    when section='audit' then 'audit' when section in ('system','settings') then 'owner' else 'desk' end);
  if start_day>end_day or end_day-start_day>366 then raise exception 'admin_invalid_period'; end if;
  first_moment:=start_day::timestamp at time zone 'Europe/Warsaw'; end_moment:=(end_day+1)::timestamp at time zone 'Europe/Warsaw';
  case section
  when 'dashboard' then
    with completion as materialized (
      select p.user_id,p.course_id,p.version,max(p.completed_at) at_time from public.learning_progress p
      join public.lessons l on (l.course_id,l.version,l.module_position,l.position)=(p.course_id,p.version,p.module_position,p.lesson_position)
      where p.completed_at is not null and l.lms_published and l.required
      group by p.user_id,p.course_id,p.version having count(*)=(select count(*) from public.lessons x where (x.course_id,x.version)=(p.course_id,p.version) and x.lms_published and x.required)
    ), events as (
      select created_at at_time,'registrations' name,count(*) count from public.profiles where created_at>=first_moment and created_at<end_moment group by created_at
      union all select updated_at,'learning',count(*) from public.learning_progress where updated_at>=first_moment and updated_at<end_moment group by updated_at
      union all select at_time,'completed',count(*) from completion where at_time>=first_moment and at_time<end_moment group by at_time
      union all select started_at,'attempts',count(*) from app_private.exam_attempts where started_at>=first_moment and started_at<end_moment group by started_at
      union all select issued_at,'certificates',count(*) from app_private.certificates where issued_at>=first_moment and issued_at<end_moment group by issued_at
    ), trends as (
      select (at_time at time zone 'Europe/Warsaw')::date as day,name,sum(count) count from events group by 1,2
    ), category_activity as (
      select k.name,count(*) count from public.enrollments e join public.courses c on c.id=e.course_id join public.categories k on k.id=c.category_id
        where e.enrolled_at>=first_moment and e.enrolled_at<end_moment group by k.name order by count desc,k.name
    )
    select jsonb_build_object('counts',jsonb_build_object(
        'users',(select count(*) from public.profiles),'courses',(select count(*) from public.courses),
        'published',(select count(*) from public.courses where status='published' and archived_at is null),
        'planned',(select count(*) from public.courses where status='coming_soon' and archived_at is null),
        'draft',(select count(*) from public.courses where status='draft' and archived_at is null),
        'archived',(select count(*) from public.courses where archived_at is not null),
        'modules',(select count(*) from public.modules m join public.courses c on (c.id,c.current_version)=(m.course_id,m.version)),
        'real_modules',(select count(distinct (b.course_id,b.version,b.module_position)) from public.lesson_bodies b join public.courses c on (c.id,c.current_version)=(b.course_id,b.version) where b.lms_content is not null or length(b.markdown)>0),
        'lessons',(select count(*) from public.lesson_bodies b join public.courses c on (c.id,c.current_version)=(b.course_id,b.version) where b.lms_content is not null or length(b.markdown)>0),
        'materials',(select count(*) from public.materials m where m.published),
        'started',(select count(*) from (select distinct user_id,course_id from public.learning_progress) x),
        'completed',(select count(*) from completion),'attempts',(select count(*) from app_private.exam_attempts),
        'certificates',(select count(*) from app_private.certificates),
        'support',(select count(*) from app_private.support_cases where status in ('new','working','waiting'))),
      'trends',coalesce((select jsonb_agg(to_jsonb(t) order by t.day,t.name) from trends t),'[]'),
      'categories',coalesce((select jsonb_agg(to_jsonb(k)) from category_activity k),'[]'),
      'test_issuer',exists(select 1 from app_private.certificate_issuers i where i.test_only and i.active)) into result;
  when 'customers' then
    with filtered as materialized (
      select u.id,u.email,u.email_confirmed_at,p.first_name,p.last_name,u.created_at,r.role,s.suspended_at
      from auth.users u join public.profiles p on p.user_id=u.id join public.user_roles r on r.user_id=u.id
      left join app_private.account_suspensions s on s.user_id=u.id
      where (term='' or strpos(lower(concat_ws(' ',u.email,u.id,p.first_name,p.last_name)),lower(term))>0)
        and (nullif(filters->>'role','') is null or r.role::text=filters->>'role')
        and (nullif(filters->>'state','') is null or (case when s.suspended_at is not null then 'suspended' when u.email_confirmed_at is not null then 'verified' else 'unverified' end)=filters->>'state')
    ), shown as (
      select f.*,
        case when app_private.admin_can('access') then (select count(distinct e.course_id) from public.course_entitlements e where e.user_id=f.id
          and e.revoked_at is null and (e.expires_at is null or e.expires_at>statement_timestamp())) end as access_count,
        (select max(x.updated_at) from public.learning_progress x where x.user_id=f.id) as last_learning
        from filtered f order by case when filters->>'sort'='email' then f.email end,f.created_at desc,f.id offset((page_no-1)*take) limit take)
    select app_private.admin_page((select jsonb_agg(to_jsonb(shown)) from shown),(select count(*) from filtered),page_no,take) into result;
  when 'customer' then
    target:=(filters->>'id')::uuid;
    select jsonb_build_object('account',jsonb_build_object('id',u.id,'email',u.email,'confirmed_at',u.email_confirmed_at,'created_at',u.created_at,
      'first_name',p.first_name,'last_name',p.last_name,'role',r.role,'suspended',s.user_id is not null,
      'expert',case when app_private.admin_can('owner') then exists(select 1 from app_private.admin_expert_reviewers x where x.user_id=u.id) end),
      'access',case when app_private.admin_can('access') then coalesce((select jsonb_agg(to_jsonb(e)) from (select course_id,source,source_reference,granted_at,expires_at,revoked_at
        from public.course_entitlements where user_id=target order by granted_at desc limit 100) e),'[]') else '[]' end,
      'progress',case when app_private.admin_can('access') then coalesce((select jsonb_agg(to_jsonb(p)) from (select course_id,version,count(*) opened,count(completed_at) completed,max(updated_at) last_activity
        from public.learning_progress where user_id=target group by course_id,version order by max(updated_at) desc limit 60) p),'[]') else '[]' end,
      'exams',case when app_private.admin_can('access') then coalesce((select jsonb_agg(to_jsonb(a)) from (select a.id,x.title,a.started_at,a.state,a.points,a.max_points from app_private.exam_attempts a
        join app_private.assessments x on x.id=a.assessment_id where a.user_id=target order by started_at desc limit 60) a),'[]') else '[]' end,
      'certificates',case when app_private.admin_can('certificates') then coalesce((select jsonb_agg(to_jsonb(c)) from (select id,serial,issued_at,revoked_at
        from app_private.certificates where user_id=target order by issued_at desc limit 60) c),'[]') else '[]' end,
      'requests',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,title,status,category,created_at from app_private.support_cases
        where user_id=target order by created_at desc limit 60) t),'[]'),
      'privacy',case when app_private.admin_can('owner') then coalesce((select jsonb_agg(to_jsonb(x)) from (select id,state,requested_at from public.account_deletion_requests
        where user_id=target order by requested_at desc limit 20) x),'[]') else '[]' end,
      'audit',case when app_private.admin_can('audit') then coalesce((select jsonb_agg(to_jsonb(x)) from (select action,created_at from public.admin_audit
        where subject_id=target order by created_at desc limit 50) x),'[]') else '[]' end)
    into result from auth.users u join public.profiles p on p.user_id=u.id join public.user_roles r on r.user_id=u.id
      left join app_private.account_suspensions s on s.user_id=u.id where u.id=target;
  when 'access' then
    with filtered as materialized (
      select e.*,u.email,c.slug,v.title from public.course_entitlements e join auth.users u on u.id=e.user_id
      join public.courses c on c.id=e.course_id join public.course_versions v on (v.course_id,v.version)=(c.id,c.current_version)
      where (term='' or strpos(lower(concat_ws(' ',u.email,e.user_id,c.slug,c.id,v.title)),lower(term))>0)
        and (nullif(filters->>'source','') is null or e.source::text=filters->>'source')
    ), shown as (select * from filtered order by granted_at desc,user_id,course_id,source,source_reference offset((page_no-1)*take) limit take)
    select app_private.admin_page((select jsonb_agg(to_jsonb(shown)) from shown),(select count(*) from filtered),page_no,take) into result;
  when 'support' then
    with filtered as materialized (
      select c.id,c.title,c.category,c.status,c.priority,c.assignee,c.revision,c.created_at,c.updated_at from app_private.support_cases c
      where (term='' or strpos(lower(concat_ws(' ',c.id,c.title)),lower(term))>0)
        and (nullif(filters->>'state','') is null or c.status=filters->>'state')
        and (nullif(filters->>'category','') is null or c.category=filters->>'category')
    ), shown as (select * from filtered order by updated_at desc,id offset((page_no-1)*take) limit take)
    select app_private.admin_page((select jsonb_agg(to_jsonb(shown)) from shown),(select count(*) from filtered),page_no,take) into result;
  when 'case' then
    target:=(filters->>'id')::uuid;
    select to_jsonb(c)||jsonb_build_object('messages',coalesce((select jsonb_agg(to_jsonb(m) order by m.id)
      from (select id,kind,body,created_at,operator from app_private.support_messages where case_id=target order by id desc limit 100) m),'[]'))
    into result from app_private.support_cases c where c.id=target;
  when 'operators' then
    select coalesce(jsonb_agg(jsonb_build_object('id',r.user_id,'label',concat_ws(' ',p.first_name,p.last_name,'·',r.role))),'[]')
    into result from public.user_roles r join public.profiles p on p.user_id=r.user_id join auth.users u on u.id=r.user_id
    where r.role in ('support','admin','superadmin') and u.email_confirmed_at is not null and not exists(select 1 from app_private.account_suspensions s where s.user_id=r.user_id);
  when 'audit' then
    with filtered as materialized (
      select a.id,a.actor_id,a.subject_id,a.action,a.created_at,a.detail from public.admin_audit a
      where a.created_at>=first_moment and a.created_at<end_moment
        and (term='' or strpos(lower(concat_ws(' ',a.action,a.actor_id,a.subject_id,a.detail->>'object')),lower(term))>0)
        and (nullif(filters->>'operation','') is null or a.action=filters->>'operation')
    ), shown as (select * from filtered order by created_at desc,id desc offset((page_no-1)*take) limit take)
    select app_private.admin_page((select jsonb_agg(to_jsonb(shown)) from shown),(select count(*) from filtered),page_no,take) into result;
  when 'certificates' then
    with filtered as materialized (
      select c.id,c.serial,c.issued_at,c.revoked_at,c.course_id,c.course_version,c.template_id,c.snapshot->>'title' title,
        exists(select 1 from storage.objects o where o.bucket_id='kursavio-private-certificates' and o.name=c.user_id::text||'/'||c.id::text||'.pdf') pdf_ready
      from app_private.certificates c
      where (term='' or strpos(lower(c.serial),lower(term))>0)
        and (nullif(filters->>'course','') is null or c.course_id=filters->>'course')
        and (nullif(filters->>'state','') is null or (case when c.revoked_at is null then 'valid' else 'revoked' end)=filters->>'state')
    ), shown as (select * from filtered order by issued_at desc,id offset((page_no-1)*take) limit take)
    select app_private.admin_page((select jsonb_agg(to_jsonb(shown)) from shown),(select count(*) from filtered),page_no,take) into result;
  when 'document' then
    target:=(filters->>'id')::uuid;
    select jsonb_build_object('id',c.id,'serial',c.serial,'issued_at',c.issued_at,'revoked_at',c.revoked_at,'course',c.course_id,
      'snapshot',c.snapshot,'first_name',c.first_name,'last_name',c.last_name,'program',to_jsonb(p),
      'history',coalesce((select jsonb_agg(jsonb_build_object('state',x.state,'requested_at',x.requested_at,'resolved_at',x.resolved_at))
        from app_private.certificate_changes x where x.certificate_id=c.id),'[]')) into result
    from app_private.certificates c join app_private.certificate_programs p on (p.course_id,p.course_version)=(c.course_id,c.course_version)
    where c.id=target;
  when 'system' then
    select jsonb_build_object('database',true,'schema',case when to_regprocedure('public.platform_public_settings()') is not null then '202612030015' else '202612030011' end,'private_storage',
      (select count(*)=2 and bool_and(not b.public) from storage.buckets b where id in ('kursavio-private-materials','kursavio-private-certificates')),
      'legal',(select count(*)=2 from app_private.current_documents()),
      'issuer',exists(select 1 from app_private.certificate_issuers i where i.active and not i.test_only),
      'test_issuer',exists(select 1 from app_private.certificate_issuers i where i.active and i.test_only)) into result;
  when 'settings' then
    select coalesce(jsonb_object_agg(k.key,jsonb_build_object('value',k.value,'revision',k.revision)),'{}')
      ||jsonb_build_object('issuer',(select jsonb_build_object('name',i.public_name,'details',i.details,'origin',i.verification_origin,
        'test',i.test_only,'approved_at',i.approved_at,'expected',i.approved_at::text) from app_private.certificate_issuers i where i.active))
      into result from app_private.admin_settings k;
  else raise exception 'admin_invalid_section';
  end case;
  return result;
end
$$;

create function public.admin_desk_update(operation text,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare target uuid; course_key text:=payload->>'course'; note text:=trim(coalesce(payload->>'reason',''));
  reference text:=payload->>'reference'; expiry timestamptz; previous app_private.support_cases;
  next_assignee uuid; person_role public.account_role; kind text:=payload->>'kind'; setting_key text:=payload->>'key'; setting_row app_private.admin_settings;
  data jsonb:=payload->'value'; item text;
begin
  if payload is null or jsonb_typeof(payload)<>'object' or octet_length(payload::text)>26000 then raise exception 'admin_invalid_data'; end if;
  perform app_private.admin_need(case when operation in ('grant','revoke') then 'access'
    when operation='case' then 'support' else 'owner' end,operation in ('suspend','privacy','role','settings','issuer','expert'));
  if operation<>'case' and length(note) not between 8 and 600 then raise exception 'admin_reason_required'; end if;
  if operation not in ('settings','issuer') then target:=(payload->>'id')::uuid; end if;
  if operation in ('revoke','suspend') and not coalesce((payload->>'confirmed')::boolean,false) then raise exception 'admin_review_required'; end if;
  case operation
  when 'grant' then
    expiry:=case when payload->>'expires' ~ '^\d{4}-\d{2}-\d{2}$' then (payload->>'expires')::date::timestamp at time zone 'Europe/Warsaw' else nullif(payload->>'expires','')::timestamptz end;
    if expiry is not null and expiry<=clock_timestamp() then raise exception 'admin_invalid_date'; end if;
    if exists(select 1 from app_private.account_suspensions where user_id=target) or exists(select 1 from public.courses where id=course_key and archived_at is not null)
      then raise exception 'admin_missing'; end if;
    reference:=coalesce(reference,gen_random_uuid()::text);
    if reference !~ '^[a-zA-Z0-9-]{1,70}$' then raise exception 'admin_invalid_data'; end if;
    if not app_private.grant_course_access(target,course_key,'admin',reference,expiry) then
      return jsonb_build_object('id',target,'reference',reference);
    end if;
    perform app_private.admin_audit_event('course_access_granted',course_key,jsonb_build_object('reason',note,'reference',reference,'expires_at',expiry),target);
  when 'revoke' then
    update public.course_entitlements e set revoked_at=clock_timestamp()
      where (e.user_id,e.course_id,e.source,e.source_reference)=(target,course_key,'admin',reference) and e.revoked_at is null;
    if found then perform app_private.admin_audit_event('course_access_revoked',course_key,jsonb_build_object('reason',note,'reference',reference),target); end if;
  when 'role' then
    perform public.set_account_role(target,(payload->>'role')::public.account_role);
    perform app_private.admin_audit_event('role_change_reason',target::text,jsonb_build_object('reason',note),target);
  when 'expert' then
    if target=auth.uid() or not exists(select 1 from public.user_roles where user_id=target and role in ('admin','superadmin'))
      or not coalesce((payload->>'confirmed')::boolean,false) then raise exception 'admin_review_required'; end if;
    if (payload->>'approved')::boolean then
      insert into app_private.admin_expert_reviewers(user_id,appointed_by) values(target,auth.uid()) on conflict do nothing;
    else delete from app_private.admin_expert_reviewers where user_id=target;
    end if;
    if found then perform app_private.admin_audit_event('expert_qualification_changed',target::text,
      jsonb_build_object('reason',note,'approved',(payload->>'approved')::boolean),target); end if;
  when 'suspend' then
    select r.role into person_role from public.user_roles r where r.user_id=target for update;
    if not found or target=auth.uid() or person_role='superadmin' then raise exception 'admin_forbidden' using errcode='42501'; end if;
    if (payload->>'suspended')::boolean then
      insert into app_private.account_suspensions(user_id,actor_id) values(target,auth.uid()) on conflict do nothing;
      if found then
        update auth.users set banned_until=clock_timestamp()+interval '100 years' where id=target;
        delete from auth.sessions where user_id=target;
        perform app_private.admin_audit_event('account_suspended',target::text,jsonb_build_object('reason',note),target);
      end if;
    else
      delete from app_private.account_suspensions where user_id=target;
      if found then
        update auth.users set banned_until=null where id=target;
        perform app_private.admin_audit_event('account_reactivated',target::text,jsonb_build_object('reason',note),target);
      end if;
    end if;
  when 'privacy' then
    if payload->>'state'<>'declined' or payload->>'state' is null then raise exception 'admin_invalid_data'; end if;
    update public.account_deletion_requests set state='declined' where id=target and state='pending' returning user_id::text into item;
    if found then perform app_private.admin_audit_event('deletion_request_declined',target::text,jsonb_build_object('reason',note),item::uuid); end if;
  when 'case' then
    select * into previous from app_private.support_cases c where c.id=target for update;
    if not found then raise exception 'admin_missing'; end if;
    if previous.revision is distinct from (payload->>'revision')::integer then raise exception 'admin_conflict' using errcode='PT409'; end if;
    next_assignee:=nullif(payload->>'assignee','')::uuid;
    if next_assignee is not null and not exists(select 1 from public.user_roles r join auth.users u on u.id=r.user_id
      where r.user_id=next_assignee and r.role in ('support','admin','superadmin') and u.email_confirmed_at is not null and not exists(
        select 1 from app_private.account_suspensions where user_id=next_assignee)) then raise exception 'admin_invalid_data'; end if;
    update app_private.support_cases set status=payload->>'state',priority=payload->>'priority',assignee=next_assignee,
      revision=revision+1,updated_at=clock_timestamp() where id=target;
    if (previous.status,previous.priority,previous.assignee) is distinct from (payload->>'state',payload->>'priority',next_assignee) then
      insert into app_private.support_messages(case_id,operator,kind,body) values(target,auth.uid(),'event',concat(previous.status,' → ',payload->>'state',' · ',payload->>'priority'));
    end if;
    if length(trim(coalesce(payload->>'message','')))>0 then
      if kind not in ('reply','note') or kind is null then raise exception 'admin_invalid_data'; end if;
      insert into app_private.support_messages(case_id,operator,kind,body) values(target,auth.uid(),kind,trim(payload->>'message'));
    end if;
    perform app_private.admin_audit_event('support_case_updated',target::text,jsonb_build_object('state',payload->>'state','priority',payload->>'priority'),previous.user_id);
  when 'settings' then
    if setting_key not in ('brand','learning','notifications','availability') or jsonb_typeof(data)<>'object' or setting_key is null
      or octet_length(data::text)>10000 then raise exception 'admin_invalid_data'; end if;
    if exists(select 1 from jsonb_each(data) e where e.key !~ '^[a-z][a-z0-9_]{1,60}$' or e.key ~ '(secret|password|token|key|smtp)' or jsonb_typeof(e.value) not in ('string','boolean','number','null'))
      then raise exception 'admin_invalid_data'; end if;
    perform pg_advisory_xact_lock(hashtextextended('admin-settings:'||setting_key,0));
    select * into setting_row from app_private.admin_settings where key=setting_key;
    if coalesce(setting_row.revision,0) is distinct from (payload->>'revision')::integer then raise exception 'admin_conflict' using errcode='PT409'; end if;
    insert into app_private.admin_settings(key,value) values(setting_key,data)
      on conflict(key) do update set value=excluded.value,revision=app_private.admin_settings.revision+1;
    perform app_private.admin_audit_event('settings_changed',setting_key,jsonb_build_object('reason',note));
  when 'issuer' then
    if not coalesce((payload->>'confirmed')::boolean,false)
      or coalesce(payload->>'origin','') !~ '^https://[a-zA-Z0-9.-]+(:[0-9]{1,5})?$'
      or coalesce(payload->>'contact','') !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
      or length(trim(coalesce(payload->>'name',''))) not between 2 and 120
      or length(concat(payload->>'details',' · ',payload->>'contact')) not between 8 and 250
      then raise exception 'admin_invalid_data'; end if;
    perform pg_advisory_xact_lock(hashtextextended('admin-certificate-issuer',0));
    if coalesce(payload->>'expected','') is distinct from coalesce((select i.approved_at::text from app_private.certificate_issuers i where i.active),'')
      then raise exception 'admin_conflict' using errcode='PT409'; end if;
    item:='verified-'||gen_random_uuid()::text;
    update app_private.certificate_issuers set active=false where active;
    insert into app_private.certificate_issuers(id,public_name,details,verification_origin,approved_at,active,test_only)
      values(item,trim(payload->>'name'),concat(payload->>'details',' · ',payload->>'contact'),payload->>'origin',clock_timestamp(),true,false);
    perform app_private.admin_audit_event('certificate_issuer_approved',item,jsonb_build_object('reason',note));
  else raise exception 'admin_invalid_operation';
  end case;
  return jsonb_build_object('id',target);
end
$$;

create function public.support_self(case_id uuid default null) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(to_jsonb(c)-'assignee'-'priority'-'source_key'||jsonb_build_object(
    'messages',case when $1 is null then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'kind',m.kind,'body',m.body,'date',m.created_at) order by m.id)
      from (select id,kind,body,created_at from app_private.support_messages where case_id=$1 and kind in ('reply','customer') order by id desc limit 100) m),'[]') end)
      order by c.created_at desc),'[]')
  from (select * from app_private.support_cases where user_id=auth.uid() and ($1 is null or id=$1) order by created_at desc limit 100) c
  where app_private.has_role('{student,editor,support,admin,superadmin}')
$$;

create function public.support_self_send(case_id uuid,category text,title text,body text) returns uuid
language plpgsql security definer set search_path='' as $$
declare target uuid:=$1;
begin
  if not app_private.has_role('{student,editor,support,admin,superadmin}') then raise exception 'admin_forbidden' using errcode='42501'; end if;
  if length(trim(coalesce($4,''))) not between 8 and 4000 then raise exception 'admin_invalid_data'; end if;
  perform pg_advisory_xact_lock(hashtextextended('support:'||auth.uid()::text,0));
  if (select count(*) from app_private.support_cases where user_id=auth.uid() and created_at>clock_timestamp()-interval '10 minutes')
    +(select count(*) from app_private.support_messages where operator=auth.uid() and kind='customer' and created_at>clock_timestamp()-interval '10 minutes')>=10 then raise exception 'admin_rate_limited'; end if;
  if target is null then
    if $2 not in ('technical','account','access','privacy') or $2 is null then raise exception 'admin_invalid_data'; end if;
    insert into app_private.support_cases(user_id,category,title,body) values(auth.uid(),$2,trim($3),trim($4)) returning id into target;
  else
    update app_private.support_cases set status='working',revision=revision+1,updated_at=clock_timestamp()
      where id=target and user_id=auth.uid() and status in ('new','working','waiting','resolved');
    if not found then raise exception 'admin_forbidden' using errcode='42501'; end if;
    insert into app_private.support_messages(case_id,operator,kind,body) values(target,auth.uid(),'customer',trim($4));
  end if;
  return target;
end
$$;

alter function public.export_account() rename to export_account_stage4;
revoke all on function public.export_account_stage4() from public,anon,authenticated;
create function public.export_account() returns jsonb language sql stable security definer set search_path='' as $$
  select public.export_account_stage4() || jsonb_build_object('support',public.support_self(null))
$$;
revoke all on function app_private.support_from_sources(),public.admin_desk(text,jsonb),public.admin_desk_update(text,jsonb),
  public.support_self(uuid),public.support_self_send(uuid,text,text,text),public.export_account() from public,anon,authenticated;
grant execute on function public.admin_desk(text,jsonb),public.admin_desk_update(text,jsonb),public.support_self(uuid),public.support_self_send(uuid,text,text,text),public.export_account() to authenticated;
