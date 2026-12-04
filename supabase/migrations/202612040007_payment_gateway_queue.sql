create function app_private.gateway_record(a app_private.payment_attempts, event jsonb) returns text
language plpgsql set search_path='' as $$
declare
  payment uuid:=(event->>'paymentId')::uuid;
  kind text:=event->>'type';
  amount bigint:=(event->>'amount')::bigint;
  currency text:=event->>'currency';
  event_id uuid;
begin
  if payment is null or kind not in ('pending','paid','failed','cancelled','expired')
    or kind is null or currency is null or amount is null then return 'invalid'; end if;
  event_id:=substring(app_private.commerce_digest(jsonb_build_array(a.gateway_account,payment,a.provider_reference,kind,amount,currency)::text) from 1 for 32)::uuid;
  return app_private.commerce_apply_payment(jsonb_build_object('provider','local_gateway','environment','test',
    'eventId',event_id,'orderId',a.order_id,'attemptId',a.id,'accountId',a.gateway_account,
    'reference',a.provider_reference,'paymentId',payment,'type',kind,'amount',amount,'currency',currency));
exception when unique_violation then return 'conflict';
end
$$;

create function app_private.gateway_session_result(a app_private.payment_attempts, payload jsonb) returns text
language plpgsql set search_path='' as $$
declare provider_result text:=payload->>'result'; result text; session_id uuid:=(payload->>'sessionId')::uuid;
begin
  if a.initiation not in ('sent','uncertain','ready') then return 'invalid'; end if;
  if provider_result='declined' and a.initiation='sent' and a.provider_payment is null and a.status='pending' then
    update app_private.payment_attempts set initiation='rejected',status='failed' where id=a.id;
    update app_private.orders set status='failed' where id=a.order_id and status='pending';
    update app_private.payment_reconciliation set state='complete',result='declined',last_checked_at=now(),lease=null,lease_until=null where attempt_id=a.id;
    return 'declined';
  end if;
  if provider_result='confirmed' and session_id is not null then
    if a.provider_session is not null and a.provider_session<>session_id::text then return 'conflict'; end if;
    result:=app_private.gateway_record(a,payload);
    if result in ('applied','ignored','duplicate','late_payment','duplicate_payment') then
      update app_private.payment_attempts set initiation='ready',provider_session=session_id::text where id=a.id;
    end if;
    return result;
  end if;
  update app_private.payment_attempts set initiation='uncertain' where id=a.id and initiation='sent';
  return 'network';
exception when unique_violation then return 'conflict';
end
$$;

create function public.commerce_gateway_machine(operation text, raw text, issued bigint, signature text, account_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  secret text;
  payload jsonb;
  now_seconds bigint:=floor(extract(epoch from statement_timestamp()));
  attempt app_private.payment_attempts;
  purchase app_private.orders;
  job app_private.payment_reconciliation;
  target uuid;
  outcome text;
  retry boolean;
  answer jsonb;
begin
  select g.gateway_key into secret from app_private.commerce_gateway_accounts g where g.id=account_id;
  if not app_private.commerce_enabled() or secret is null or issued is null or issued not between now_seconds-60 and now_seconds+10
    or raw is null or octet_length(raw)>8192 or operation is null or length(operation)>16
    or signature is null or signature !~ '^[0-9a-f]{64}$' or
    extensions.digest(convert_to(signature,'UTF8'),'sha256')<>extensions.digest(convert_to(encode(
      extensions.hmac(convert_to(concat_ws(E'\n','kursavio-gateway-machine-v1',account_id,operation,issued,raw),'UTF8'),decode(secret,'hex'),'sha256'),'hex'),'UTF8'),'sha256')
    then raise exception 'commerce_gateway_forbidden' using errcode='42501'; end if;
  payload:=raw::jsonb;
  if operation='claim' then
    update app_private.payment_reconciliation q set state='review',result=coalesce(q.result,'network'),lease=null,lease_until=null
      where q.state='queued' and q.tries>=8 and q.lease_until<=now()
      and exists(select 1 from app_private.payment_attempts a where (a.id,a.gateway_account)=(q.attempt_id,account_id));
    with pick as (
      select q.attempt_id from app_private.payment_reconciliation q join app_private.payment_attempts a on a.id=q.attempt_id
        where a.gateway_account=account_id and q.state='queued' and q.available_at<=now() and q.tries<8
        and (q.lease_until is null or q.lease_until<=now())
      order by q.available_at,q.attempt_id limit 1 for update of q skip locked
    ), taken as (
      update app_private.payment_reconciliation q set lease=gen_random_uuid(),lease_until=now()+interval '60 seconds',tries=q.tries+1
      from pick p where p.attempt_id=q.attempt_id returning q.attempt_id,q.lease
    ) select app_private.gateway_attempt_state(a)||jsonb_build_object('lease',q.lease) into answer
      from taken q join app_private.payment_attempts a on a.id=q.attempt_id;
    return answer;
  end if;
  if operation='event' then
    select a.id into target from app_private.payment_attempts a where (a.gateway_account,a.provider_reference)=(account_id,(payload->>'reference')::uuid);
  else
    target:=(payload->>'attemptId')::uuid;
  end if;
  select a.order_id into purchase.id from app_private.payment_attempts a where (a.id,a.gateway_account)=(target,account_id);
  if not found then return jsonb_build_object('result','invalid'); end if;
  select * into purchase from app_private.orders o where (o.id,o.environment)=(purchase.id,'test') for update;
  if not found then return jsonb_build_object('result','invalid'); end if;
  select * into attempt from app_private.payment_attempts a where (a.id,a.gateway_account)=(target,account_id) for update;
  if operation='event' then
    outcome:=app_private.gateway_record(attempt,payload);
    if outcome in ('conflict','mismatch') then
      update app_private.payment_reconciliation q set state='review',result='mismatch',last_checked_at=now(),lease=null,lease_until=null where q.attempt_id=target;
    elsif outcome in ('applied','ignored','duplicate','duplicate_payment','late_payment') and payload->>'type'<>'pending' then
      update app_private.payment_reconciliation q set state='complete',result=case when payload->>'type'='paid' then 'confirmed' else 'declined' end,
        last_checked_at=now(),lease=null,lease_until=null where q.attempt_id=target and attempt.provider_session is not null and q.state<>'review'
        and (payload->>'type'='paid' or attempt.status<>'paid');
    end if;
    return jsonb_build_object('result',outcome);
  end if;
  if operation='dispatch' then
    if attempt.initiation<>'reserved' then return app_private.gateway_attempt_state(attempt)||jsonb_build_object('dispatch',false); end if;
    if app_private.commerce_status(purchase) not in ('pending','failed') or not app_private.gateway_order_ready(purchase) then
      update app_private.payment_attempts set initiation='rejected',status='cancelled' where id=target;
      return jsonb_build_object('error','changed');
    end if;
    update app_private.payment_attempts set initiation='sent' where id=target returning * into attempt;
    insert into app_private.payment_reconciliation(attempt_id,available_at) values(target,now()+interval '12 seconds') on conflict do nothing;
    return app_private.gateway_attempt_state(attempt)||jsonb_build_object('dispatch',true);
  end if;
  if operation='init_result' then
    outcome:=app_private.gateway_session_result(attempt,payload);
    if outcome in ('conflict','mismatch','invalid') then
      update app_private.payment_reconciliation q set state='review',result='mismatch',last_checked_at=now(),lease=null,lease_until=null where q.attempt_id=target;
    end if;
    select * into attempt from app_private.payment_attempts where id=target;
    return app_private.gateway_attempt_state(attempt)||jsonb_build_object('result',outcome);
  end if;
  if operation='poll_result' then
    select * into job from app_private.payment_reconciliation q where q.attempt_id=target and q.lease=(payload->>'lease')::uuid
      and q.lease_until>now() and q.state='queued' for update;
    if not found then return jsonb_build_object('result','stale'); end if;
    if payload->>'result'='confirmed' then
      outcome:=app_private.gateway_session_result(attempt,payload);
      if outcome in ('applied','ignored','duplicate','late_payment','duplicate_payment') then
        select * into attempt from app_private.payment_attempts where id=target;
        outcome:=case attempt.status when 'paid' then 'confirmed' when 'pending' then 'pending' else 'declined' end;
      else outcome:='mismatch'; end if;
    elsif payload->>'result'='not_found' then outcome:='not_found';
    else outcome:='network';
    end if;
    retry:=outcome in ('pending','not_found','network') and job.tries<8;
    update app_private.payment_reconciliation q set result=outcome,last_checked_at=now(),
      lease=null,lease_until=null,available_at=now()+make_interval(secs=>least(900,10*(1<<job.tries))),
      state=case when retry then 'queued' when outcome in ('confirmed','declined') then 'complete' else 'review' end
      where q.attempt_id=target;
    return jsonb_build_object('result',outcome);
  end if;
  return jsonb_build_object('result','invalid');
exception when invalid_text_representation or numeric_value_out_of_range then return jsonb_build_object('result','invalid');
end
$$;

create function public.commerce_gateway_admin(operation text,target uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare data jsonb;
begin
  perform app_private.admin_need('sales_ops',operation='retry');
  if operation='retry' then
    if not app_private.commerce_rate_limit(app_private.assessment_user(),'gateway-retry',8) then return null; end if;
    update app_private.payment_reconciliation q set available_at=now(),state='queued',tries=0,lease=null,lease_until=null
      where q.attempt_id=target and q.state='review' and exists(select 1 from app_private.payment_attempts a
        join app_private.orders o on o.id=a.order_id where a.id=target and a.gateway_account is not null and o.environment='test');
    if not found then return null; end if;
    perform app_private.admin_audit_event('commerce_gateway_reconciliation_retry',target::text,'{"environment":"test"}');
    return jsonb_build_object('id',target);
  end if;
  if operation<>'report' then return null; end if;
  select jsonb_build_object(
    'accountConfigured',exists(select 1 from app_private.commerce_gateway_accounts),
    'lastNotification', (select max(e.received_at) from app_private.payment_events e where e.gateway_account is not null),
    'lastRead', (select max(q.last_checked_at) from app_private.payment_reconciliation q),
    'lastReadSuccess',(select max(q.last_checked_at) from app_private.payment_reconciliation q where q.result in ('confirmed','declined','pending')),
    'pending',(select count(*) from app_private.payment_attempts a where a.gateway_account is not null and a.status='pending'),
    'mismatches',(select count(*) from app_private.payment_events e where e.gateway_account is not null and e.outcome='mismatch'),
    'duplicates',(select count(*) from app_private.payment_events e where e.gateway_account is not null and e.outcome='duplicate_payment'),
    'late',(select count(*) from app_private.payment_events e where e.gateway_account is not null and e.outcome='late_payment'),
    'fulfillmentIssues',(select count(*) from app_private.orders o where o.fulfillment='needs_review' and exists(select 1 from app_private.payment_attempts a where a.order_id=o.id and a.gateway_account is not null)),
    'queued',(select count(*) from app_private.payment_reconciliation q where q.state='queued'),
    'oldest',(select min(q.created_at) from app_private.payment_reconciliation q where q.state='queued'),
    'review',(select count(*) from app_private.payment_reconciliation q where q.state='review'),
    'events',coalesce((select jsonb_agg(to_jsonb(row) order by row.received_at desc) from (
      select e.event_type,e.outcome,e.received_at,e.amount_grosze,o.number,o.id as order_id from app_private.payment_events e
      join app_private.orders o on o.id=e.order_id where e.gateway_account is not null order by e.received_at desc,e.event_id limit 20) row),'[]'),
    'queue',coalesce((select jsonb_agg(to_jsonb(row) order by row.created_at desc) from (
      select q.attempt_id,q.created_at,q.state,q.tries,q.result,q.last_checked_at,q.available_at,o.number,o.id as order_id
      from app_private.payment_reconciliation q join app_private.payment_attempts a on a.id=q.attempt_id join app_private.orders o on o.id=a.order_id
      order by case q.state when 'review' then 0 when 'queued' then 1 else 2 end,q.created_at desc,q.attempt_id limit 25) row),'[]')
  ) into data;
  return data;
end
$$;

revoke all on function app_private.gateway_record(app_private.payment_attempts,jsonb),app_private.gateway_session_result(app_private.payment_attempts,jsonb),
  public.commerce_gateway_machine(text,text,bigint,text,uuid),public.commerce_gateway_admin(text,uuid) from public,anon,authenticated;
grant execute on function public.commerce_gateway_machine(text,text,bigint,text,uuid) to anon;
grant execute on function public.commerce_gateway_admin(text,uuid) to authenticated;

create or replace function app_private.commerce_order_detail(o app_private.orders, with_buyer boolean default false) returns jsonb
language sql stable set search_path='' as $$
  select app_private.commerce_order_summary(o) || jsonb_build_object(
    'email',case when with_buyer then o.buyer_email end,'buyerId',case when with_buyer then o.buyer_id end,
    'documents',(select coalesce(jsonb_agg(jsonb_build_object('kind',d.kind,'version',d.version,'title',d.title,
      'body',d.body,'accepted',d.accepted,'recordedAt',d.recorded_at) order by array_position(array['terms','delivery','commencement','withdrawal','marketing'],d.kind)),'[]'::jsonb)
      from app_private.order_legal_acceptances d where d.order_id=o.id),
    'attempts',(select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'providerSession',a.provider_session,'provider',a.provider,'initiation',a.initiation,'status',a.status,'method',a.method,
      'amount',a.amount_grosze,'currency',a.currency,'createdAt',a.created_at,'paidAt',a.paid_at,'scheduled',a.simulated_at is not null)
      order by a.created_at desc,a.id),'[]'::jsonb) from app_private.payment_attempts a where a.order_id=o.id))
$$;
