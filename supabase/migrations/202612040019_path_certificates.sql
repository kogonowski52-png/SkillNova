create table app_private.path_completions (
  item_id uuid primary key references app_private.order_items,
  completed_at timestamptz not null default now()
);
create table app_private.path_project_reviews (
  item_id uuid primary key references app_private.order_items,
  reviewed_by uuid references auth.users on delete set null,
  reviewed_at timestamptz not null default now()
);
alter table app_private.path_completions enable row level security;
alter table app_private.path_project_reviews enable row level security;
revoke all on app_private.path_completions,app_private.path_project_reviews from public,anon,authenticated;
alter table app_private.certificates alter column course_id drop not null,
  alter column course_version drop not null,alter column attempt_id drop not null,
  add column path_item_id uuid references app_private.path_completions(item_id),
  add constraint certificate_subject check(
    (path_item_id is null and template_id<>'path-v1' and course_id is not null and course_version is not null and attempt_id is not null) or
    (path_item_id is not null and template_id='path-v1' and course_id is null and course_version is null and attempt_id is null));
create unique index certificate_path_one_current on app_private.certificates(user_id,path_item_id)
  where revoked_at is null and path_item_id is not null;

create function app_private.path_pass(who uuid,c app_private.order_item_courses) returns boolean
language sql stable set search_path='' as $$
  select app_private.course_lessons_complete(who,c.course_id,c.course_version)
    and (c.required_assessment is null or exists(select 1 from app_private.exam_passes p
      where (p.user_id,p.assessment_id)=(who,c.required_assessment)))
    and not exists(select 1 from unnest(c.required_quizzes) q(id) where not exists(
      select 1 from app_private.exam_passes p where (p.user_id,p.assessment_id)=(who,q.id)))
$$;

create function public.learning_offers(section text, target uuid default null, page_no integer default 1) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare buyer uuid:=app_private.assessment_user();
begin
  if buyer is null or not app_private.commerce_enabled() or section not in ('bundle','path','premium','skills')
    or exists(select 1 from app_private.account_suspensions where user_id=buyer) then return null; end if;
  return (with matching as (
    select i.*,o.buyer_id,o.number,o.fulfilled_at,p.starts_at,p.ends_at,p.revoked_at,done.completed_at
    from app_private.orders o join app_private.order_items i on i.order_id=o.id
    left join app_private.premium_periods p on p.item_id=i.id
    left join app_private.path_completions done on done.item_id=i.id
    where o.buyer_id=buyer and o.environment='test' and o.fulfillment='fulfilled' and (target is null or i.id=target)
      and (i.product_kind=section or (section='premium' and p.item_id is not null) or
        (section='skills' and i.product_kind='path'))
  ), page as (
    select * from matching order by fulfilled_at desc,id limit 12 offset (greatest(1,least(coalesce(page_no,1),10000))-1)*12
  )
  select jsonb_build_object('total',(select count(*) from matching),'rows',coalesce(jsonb_agg(jsonb_build_object(
    'id',i.id,'orderId',i.order_id,'number',i.number,'kind',i.product_kind,'title',i.title,
    'amount',i.amount_grosze,'snapshot',i.offer_snapshot,'completedAt',i.completed_at,'certificate',(
      select c.id from app_private.certificates c where c.path_item_id=i.id and c.user_id=buyer and c.revoked_at is null),
    'start',i.starts_at,'end',i.ends_at,'remainingSeconds',greatest(0,floor(extract(epoch from (i.ends_at-statement_timestamp())))),'state',case when i.revoked_at is not null or app_private.finance_item_revoked(i.order_id,i.id) then 'refunded'
      when i.starts_at>statement_timestamp() then 'scheduled'
      when i.ends_at<=statement_timestamp() then 'expired'
      when i.ends_at<=statement_timestamp()+interval '168 hours' then 'ending' else 'active' end,
    'projectApproved',exists(select 1 from app_private.path_project_reviews p where p.item_id=i.id),
    'courses',(select coalesce(jsonb_agg(app_private.lms_card(c,cv)||
      jsonb_build_object('title',ic.title,'snapshotVersion',ic.course_version,'courseCompleted',
        case when i.product_kind='path' then app_private.path_pass(buyer,ic)
          else app_private.course_lessons_complete(buyer,ic.course_id,ic.course_version) end,
        'requiredExam',ic.required_assessment is not null,'examPassed',pass.assessment_id is not null,
        'score',case when attempt.max_points>0 then (attempt.points*100)/attempt.max_points end)
      order by ic.position,ic.course_id),'[]') from app_private.order_item_courses ic
      join public.courses c on c.id=ic.course_id
      join public.course_versions cv on (cv.course_id,cv.version)=(c.id,c.current_version)
      left join app_private.exam_passes pass on (pass.user_id,pass.assessment_id)=(buyer,ic.required_assessment)
      left join app_private.exam_attempts attempt on attempt.id=pass.attempt_id where ic.item_id=i.id))
    order by i.fulfilled_at desc,i.id),'[]')) from page i);
end
$$;

create function public.path_project_approve(target uuid, reason text) returns boolean
language plpgsql security definer set search_path='' as $$
declare o app_private.orders;
begin
  perform app_private.admin_need('certificates',true);
  select o1.* into o from app_private.orders o1 join app_private.order_items i on i.order_id=o1.id
    where i.id=target and i.product_kind='path' and i.offer_snapshot->'project'='true'
      and o1.environment='test' and o1.fulfillment='fulfilled' for update of o1;
  if not found or length(btrim(coalesce(reason,''))) not between 10 and 1500 or not app_private.commerce_enabled()
    or app_private.finance_item_revoked(o.id,target)
    then raise exception 'path_project_unavailable' using errcode='42501'; end if;
  insert into app_private.path_project_reviews(item_id,reviewed_by) values(target,auth.uid()) on conflict do nothing;
  if found then perform app_private.admin_audit_event('path_project_approved',target::text,jsonb_build_object('reason',btrim(reason)),o.buyer_id); end if;
  return true;
end
$$;

create function public.path_finish(target uuid, given text default null, family text default null, confirmed boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare buyer uuid:=app_private.assessment_user(); o app_private.orders; i app_private.order_items;
  issuer app_private.certificate_issuers; recorded timestamptz; issued uuid; n1 text; n2 text; learning_minutes integer;
begin
  if buyer is null or not app_private.commerce_enabled() or exists(select 1 from app_private.account_suspensions where user_id=buyer)
    then raise exception 'path_unavailable' using errcode='42501'; end if;
  select a.* into o from app_private.orders a join app_private.order_items line on line.order_id=a.id
    where line.id=target and line.product_kind='path' and a.buyer_id=buyer and a.environment='test'
      and a.fulfillment='fulfilled' for update of a;
  if not found then raise exception 'path_unavailable' using errcode='42501'; end if;
  select * into i from app_private.order_items where id=target;
  select completed_at into recorded from app_private.path_completions where item_id=target;
  if recorded is null then
    if app_private.finance_item_revoked(o.id,target) or not exists(select 1 from app_private.order_item_courses where item_id=target)
      or exists(select 1 from app_private.order_item_courses c where c.item_id=target and not app_private.path_pass(buyer,c))
      or (i.offer_snapshot->'project'='true' and not exists(select 1 from app_private.path_project_reviews where item_id=target))
      then return jsonb_build_object('error','requirements'); end if;
    insert into app_private.path_completions(item_id) values(target) returning completed_at into recorded;
    perform app_private.finance_notice(o.id,target,'path_completed');
  end if;
  if confirmed is distinct from true then return jsonb_build_object('completedAt',recorded); end if;
  if i.offer_snapshot->'certificate' is distinct from 'true'::jsonb then return jsonb_build_object('error','program'); end if;
  n1:=app_private.certificate_name(given,80); n2:=app_private.certificate_name(family,100);
  if n1 is null or n2 is null then return jsonb_build_object('error','name'); end if;
  select id into issued from app_private.certificates where user_id=buyer and path_item_id=target order by issued_at desc limit 1;
  if issued is not null then return jsonb_build_object('certificate',issued); end if;
  select * into issuer from app_private.certificate_issuers x where x.active and x.test_only and x.approved_at<=now() for share;
  if not found then return jsonb_build_object('error','issuer'); end if;
  select coalesce(sum(l.minutes),0) into learning_minutes from app_private.order_item_courses ic join public.lessons l
    on (l.course_id,l.version)=(ic.course_id,ic.course_version) where ic.item_id=target and l.lms_published;
  insert into app_private.certificates(user_id,path_item_id,template_id,issuer_id,serial,issued_at,first_name,last_name,snapshot)
    values(buyer,target,'path-v1',issuer.id,app_private.certificate_serial(now()),now(),n1,n2,jsonb_build_object(
      'title',i.title,'version','Wydanie '||(i.offer_snapshot->>'edition'),'completed',recorded,'competencies',array(
        select left(goal,200) from jsonb_array_elements_text(i.offer_snapshot->'goals') with ordinality as x(goal,n)
        order by n limit 5),
      'estimated',learning_minutes,'score',null,'issuer',issuer.public_name,'issuerDetails',issuer.details,
      'origin',issuer.verification_origin,'example',true)) returning id into issued;
  perform app_private.finance_notice(o.id,target,'path_certificate');
  return jsonb_build_object('certificate',issued);
end
$$;

revoke all on function app_private.path_pass(uuid,app_private.order_item_courses),
  public.learning_offers(text,uuid,integer),public.path_project_approve(uuid,text),public.path_finish(uuid,text,text,boolean)
  from public,anon,authenticated;
grant execute on function public.learning_offers(text,uuid,integer),public.path_project_approve(uuid,text),public.path_finish(uuid,text,text,boolean)
  to authenticated;

create or replace function public.certificate_admin_change(request_id uuid,decision text,reason text) returns boolean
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
  if c.path_item_id is not null then perform app_private.admin_need('certificates',true); end if;
  if decision='accept' then
    if c.revoked_at is not null then raise exception 'not_available' using errcode='42501'; end if;
    update app_private.certificates set revoked_at=now_at where id=c.id;
    insert into app_private.certificates(user_id,course_id,course_version,attempt_id,template_id,issuer_id,serial,issued_at,first_name,last_name,snapshot,supersedes,path_item_id)
      values(c.user_id,c.course_id,c.course_version,c.attempt_id,c.template_id,c.issuer_id,app_private.certificate_serial(now_at),now_at,
        r.desired_first,r.desired_last,c.snapshot,c.id,c.path_item_id) returning id into replacement;
  end if;
  update app_private.certificate_changes set state=case when decision='accept' then 'accepted' else 'declined' end,
    resolved_at=now_at where id=r.id;
  insert into public.admin_audit(actor_id,subject_id,action,detail) values(auth.uid(),c.user_id,'certificate_change_'||decision,
    jsonb_build_object('document',c.id,'replacement',replacement,'request',r.id,'reason',btrim(reason)));
  return true;
end
$$;
create or replace function public.certificate_admin_revoke(document uuid,reason text) returns boolean
language plpgsql security definer set search_path='' as $$
declare owner uuid;
begin
  if not app_private.has_role(array['admin','superadmin']::public.account_role[])
    or reason is null or length(btrim(reason)) not between 10 and 1500 then raise exception 'forbidden' using errcode='42501'; end if;
  if exists(select 1 from app_private.certificates c where c.id=document and c.path_item_id is not null) then
    perform app_private.admin_need('certificates',true);
  end if;
  update app_private.certificates c set revoked_at=clock_timestamp() where c.id=document and c.revoked_at is null returning c.user_id into owner;
  if found then
    insert into public.admin_audit(actor_id,subject_id,action,detail) values(auth.uid(),owner,'certificate_revoked',jsonb_build_object('document',document,'reason',btrim(reason)));
    return true;
  end if;
  return exists(select 1 from app_private.certificates c where c.id=document);
end
$$;
