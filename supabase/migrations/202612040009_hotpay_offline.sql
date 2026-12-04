-- HotPay is exposed only through an explicitly provisioned offline account.
alter table app_private.commerce_gateway_accounts
  drop constraint commerce_gateway_accounts_provider_check,
  add constraint commerce_gateway_accounts_provider_check check(provider in ('local_gateway','hotpay'));

alter table app_private.payment_attempts
  drop constraint commerce_attempt_provider_scope,
  alter column provider_payment type text using provider_payment::text,
  add column hotpay_checkout_url text,
  add constraint commerce_attempt_provider_scope check (
    (provider='simulator' and gateway_account is null and provider_reference is null and provider_payment is null and provider_session is not null and initiation='ready') or
    (provider in ('local_gateway','hotpay') and gateway_account is not null and provider_reference is not null
      and method in ('blik','transfer') and simulated_at is null and simulated_event is null)
  ),
  add constraint commerce_attempt_external_payment check(provider_payment is null or provider_payment ~ '^[!-:<-~]{1,128}$'),
  add constraint commerce_attempt_hotpay_url check(hotpay_checkout_url is null or
    (provider='hotpay' and initiation='ready' and length(hotpay_checkout_url)<=1500
      and hotpay_checkout_url ~ '^https://checkout[.]kursavio[.]test/platnosc/[A-Za-z0-9_~./-]+([?].*)?$'));

alter table app_private.payment_events
  drop constraint commerce_event_provider_scope,
  drop constraint payment_events_outcome_check,
  alter column provider_payment type text using provider_payment::text,
  add constraint commerce_event_provider_scope check (
    (provider='simulator' and gateway_account is null and provider_payment is null and event_type in ('paid','failed','cancelled','expired')) or
    (provider='local_gateway' and gateway_account is not null and provider_payment is not null and event_type in ('pending','paid','failed','cancelled','expired')) or
    (provider='hotpay' and gateway_account is not null and provider_payment ~ '^[!-:<-~]{1,128}$'
      and provider_payment is not null and event_type in ('pending','paid','failed'))
  ),
  add constraint payment_events_outcome_check check(outcome in ('applied','ignored','mismatch','duplicate_payment','late_payment','different_payment'));

alter table app_private.payment_reconciliation
  drop constraint payment_reconciliation_result_check,
  add constraint payment_reconciliation_result_check check(result in
    ('pending','confirmed','declined','not_found','network','mismatch','invalid','market_expired','unclassified','multiple'));

alter table app_private.commerce_limit_versions
  drop constraint commerce_limit_versions_source_check,
  add constraint commerce_limit_versions_source_check check(source in (
    'https://podatki.gov.pl/poradniki-i-informatory/dzialalnosc-nierejestrowana',
    'https://www.podatki.gov.pl/poradniki-i-informatory/dzialalnosc-nierejestrowana',
    'https://biznes.gov.pl/pl/firma/zakladanie-firmy/chce-wiedziec-jak-zalozyc-wlasna-firme/dzialalnosc-nierejestrowa-oraz-inne-sytuacje-w-ktorych-nie-trzeba-rejestrowac-firmy'
  ));

alter table app_private.payment_attempts add unique(id,gateway_account);
alter table app_private.payment_events add foreign key(attempt_id,gateway_account)
  references app_private.payment_attempts(id,gateway_account);

create table app_private.hotpay_payment_identities (
  gateway_account uuid not null,
  provider_payment text not null check(provider_payment ~ '^[!-:<-~]{1,128}$'),
  attempt_id uuid not null,
  created_at timestamptz not null default now(),
  primary key(gateway_account,provider_payment),
  foreign key(attempt_id,gateway_account) references app_private.payment_attempts(id,gateway_account)
);

create table app_private.hotpay_payment_observations (
  attempt_id uuid not null references app_private.payment_attempts,
  source text not null check(source in ('read','notification')),
  provider_reference uuid not null,
  provider_payment text not null check(provider_payment ~ '^[!-:<-~]{1,128}$'),
  raw_status text not null check(raw_status ~ '^[A-Za-z0-9._ -]{1,64}$'),
  amount_grosze bigint not null check(amount_grosze between 1 and 25769803764),
  recorded_at timestamptz not null default now(),
  primary key(attempt_id,source,provider_reference,provider_payment,raw_status,amount_grosze)
);
alter table app_private.hotpay_payment_identities enable row level security;
alter table app_private.hotpay_payment_observations enable row level security;
revoke all on app_private.hotpay_payment_identities,app_private.hotpay_payment_observations from public,anon,authenticated;

create or replace function app_private.commerce_test_provider() returns text
language sql stable set search_path='' as $$
  select coalesce((select provider from app_private.commerce_gateway_accounts),'simulator')
$$;

create or replace function public.commerce_gateway_customer(operation text, target uuid, account_id uuid, request_key uuid default null, selected_method text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  buyer uuid:=app_private.assessment_user();
  account app_private.commerce_gateway_accounts;
  o app_private.orders;
  a app_private.payment_attempts;
begin
  select * into account from app_private.commerce_gateway_accounts g where g.id=account_id and g.environment='test';
  if buyer is null or not app_private.commerce_enabled() or account.id is null then return null; end if;
  if operation='lookup' then
    return (select app_private.gateway_attempt_state(p) from app_private.payment_attempts p join app_private.orders s on s.id=p.order_id
      where (p.id,p.gateway_account,s.buyer_id,s.environment)=(target,account_id,buyer,'test'));
  end if;
  if operation<>'begin' or request_key is null or selected_method is null or selected_method not in ('blik','transfer') or (account.provider='hotpay' and selected_method<>'transfer') then
    return jsonb_build_object('error','input');
  end if;
  if not app_private.commerce_rate_limit(buyer,'gateway-init',12) then return jsonb_build_object('error','rate'); end if;
  select * into o from app_private.orders where (id,buyer_id,environment)=(target,buyer,'test') for update;
  if not found then return null; end if;
  select * into a from app_private.payment_attempts p where p.order_id=o.id and p.request_key=commerce_gateway_customer.request_key;
  if not found and app_private.commerce_status(o) in ('pending','failed') then
    select * into a from app_private.payment_attempts p where p.order_id=o.id and p.status='pending' order by p.created_at desc limit 1;
  end if;
  if found then
    if a.gateway_account is distinct from account_id or a.method<>selected_method then return jsonb_build_object('error','idempotency'); end if;
    return app_private.gateway_attempt_state(a);
  end if;
  if app_private.commerce_status(o) not in ('pending','failed') then return jsonb_build_object('error','inactive'); end if;
  if not app_private.gateway_order_ready(o) then return jsonb_build_object('error','changed'); end if;
  if (select count(*) from app_private.payment_attempts where order_id=o.id)>=8 then return jsonb_build_object('error','attempts'); end if;
  insert into app_private.payment_attempts(order_id,request_key,provider,method,amount_grosze,currency,gateway_account,provider_reference,initiation)
    values(o.id,request_key,account.provider,selected_method,o.total_grosze,o.currency,account_id,gen_random_uuid(),'reserved') returning * into a;
  update app_private.orders set status='pending' where id=o.id and status='failed';
  return app_private.gateway_attempt_state(a);
end
$$;

create or replace function app_private.commerce_apply_payment(event jsonb) returns text
language plpgsql set search_path='' as $$
declare
  attempt_id uuid:=(event->>'attemptId')::uuid;
  callback_id uuid:=(event->>'eventId')::uuid;
  order_id uuid:=(event->>'orderId')::uuid;
  kind text:=event->>'type';
  amount bigint:=(event->>'amount')::bigint;
  currency text:=event->>'currency';
  source text:=event->>'provider';
  account_id uuid:=(event->>'accountId')::uuid;
  payment_id text:=event->>'paymentId';
  payment_owner uuid;
  reference_id uuid:=(event->>'reference')::uuid;
  digest text:=app_private.commerce_digest(event::text);
  o app_private.orders;
  a app_private.payment_attempts;
  outcome text;
  prior_digest text;
begin
  if not app_private.commerce_enabled() or event->>'environment' is distinct from 'test' or source is distinct from app_private.commerce_test_provider()
    or (source='hotpay' and kind not in ('pending','failed','paid'))
    or kind is null or kind not in ('paid','failed','cancelled','expired','pending') or (source='simulator' and kind='pending') or amount is null or amount not between 1 and 25769803764
    or currency is null or currency !~ '^[A-Z]{3}$' or callback_id is null or order_id is null or attempt_id is null then return 'invalid'; end if;
  select * into o from app_private.orders where id=order_id and environment='test' for update;
  if not found then return 'invalid'; end if;
  select * into a from app_private.payment_attempts p where (p.id,p.order_id,p.provider)=(attempt_id,o.id,source) for update;
  if not found then return 'invalid'; end if;
  if source='simulator' then
    if a.provider_session is distinct from event->>'sessionId' then return 'invalid'; end if;
  elsif account_id is null or payment_id is null or payment_id !~ '^[!-:<-~]{1,128}$' or reference_id is null or a.gateway_account is distinct from account_id
    or a.provider_reference is distinct from reference_id or a.initiation in ('reserved','rejected') then return 'invalid';
  elsif source='local_gateway' and a.provider_payment is not null and a.provider_payment<>payment_id then return 'conflict';
  end if;
  if source='hotpay' then
    insert into app_private.hotpay_payment_identities(gateway_account,provider_payment,attempt_id)
    values(account_id,payment_id,a.id) on conflict do nothing;
    select h.attempt_id into payment_owner from app_private.hotpay_payment_identities h
      where (h.gateway_account,h.provider_payment)=(account_id,payment_id);
    if payment_owner is distinct from a.id then
      insert into app_private.hotpay_payment_observations(attempt_id,source,provider_reference,provider_payment,raw_status,amount_grosze)
      values(a.id,'notification',reference_id,payment_id,kind,amount) on conflict do nothing;
      return 'conflict';
    end if;
  end if;
  if amount<>o.total_grosze or amount<>a.amount_grosze or currency<>o.currency or currency<>a.currency then outcome:='mismatch';
  elsif source='hotpay' and a.provider_payment is not null and a.provider_payment<>payment_id then
    if kind='paid' and o.status='paid' then outcome:='duplicate_payment'; else outcome:='different_payment'; end if;
  elsif a.status='paid' or (kind='pending' and a.status<>'pending') then outcome:='ignored';
  elsif kind='paid' and o.status='paid' then outcome:='duplicate_payment';
  elsif kind='paid' and app_private.commerce_status(o) in ('expired','cancelled') then outcome:='late_payment';
  elsif kind<>'paid' and a.status<>'pending' then outcome:='ignored';
  else outcome:='applied';
  end if;
  insert into app_private.payment_events(provider,event_id,order_id,attempt_id,event_type,amount_grosze,currency,environment,payload_hash,outcome,gateway_account,provider_payment)
  values(a.provider,callback_id,o.id,a.id,kind,amount,currency,'test',digest,outcome,account_id,payment_id) on conflict do nothing;
  if not found then
    select e.payload_hash into prior_digest from app_private.payment_events e where (e.provider,e.event_id)=(a.provider,callback_id);
    if prior_digest=digest then return 'duplicate'; end if;
    return 'conflict';
  end if;
  if outcome='mismatch' then
    update app_private.orders set review_reason='payment_mismatch' where id=o.id and status<>'paid' and review_reason is null;
    return outcome;
  end if;
  if source='hotpay' and a.provider_payment is not null and a.provider_payment<>payment_id then
    update app_private.orders set review_reason=case when outcome='duplicate_payment' then 'duplicate_payment'
      else coalesce(review_reason,'payment_mismatch') end where id=o.id;
    return outcome;
  end if;
  if source in ('local_gateway','hotpay') then
    update app_private.payment_attempts set provider_payment=payment_id where id=a.id and provider_payment is null;
  end if;
  if outcome='ignored' or kind='pending' then return outcome; end if;

  update app_private.payment_attempts set status=kind,paid_at=case when kind='paid' then now() end,
    simulated_at=null,simulated_event=null where id=a.id;
  if outcome='duplicate_payment' then
    update app_private.orders set review_reason='duplicate_payment' where id=o.id;
  elsif outcome='late_payment' then
    update app_private.orders set status='paid',paid_at=now(),fulfillment='needs_review',review_reason='late_payment' where id=o.id;
    insert into app_private.notification_outbox(order_id,kind) values(o.id,'paid'),(o.id,'fulfillment_issue') on conflict do nothing;
  elsif kind='paid' then
    update app_private.orders set status='paid',paid_at=now(),fulfillment='pending',review_reason=null where id=o.id;
    insert into app_private.fulfillment_events(order_id,outcome) values(o.id,'queued');
    insert into app_private.notification_outbox(order_id,kind) values(o.id,'paid') on conflict do nothing;
  elsif o.status in ('pending','failed') then
    if o.expires_at<=statement_timestamp() then
      update app_private.orders set status='expired' where id=o.id;
    elsif not exists(select 1 from app_private.payment_attempts p where p.order_id=o.id and p.status='pending') then
      update app_private.orders set status='failed' where id=o.id;
    end if;
    if kind='failed' then
      insert into app_private.notification_outbox(order_id,kind) values(o.id,'failed') on conflict do nothing;
    end if;
  end if;
  return outcome;
end
$$;

create or replace function app_private.gateway_record(a app_private.payment_attempts, event jsonb) returns text
language plpgsql set search_path='' as $$
declare
  payment text:=event->>'paymentId';
  kind text:=event->>'type';
  amount bigint:=(event->>'amount')::bigint;
  currency text:=event->>'currency';
  event_id uuid;
begin
  if a.provider='local_gateway' then payment:=payment::uuid::text; end if;
  if payment is null or kind not in ('pending','paid','failed','cancelled','expired')
    or kind is null or currency is null or amount is null then return 'invalid'; end if;
  event_id:=substring(app_private.commerce_digest(jsonb_build_array(a.gateway_account,payment,a.provider_reference,kind,amount,currency)::text) from 1 for 32)::uuid;
  return app_private.commerce_apply_payment(jsonb_build_object('provider',a.provider,'environment','test',
    'eventId',event_id,'orderId',a.order_id,'attemptId',a.id,'accountId',a.gateway_account,
    'reference',a.provider_reference,'paymentId',payment,'type',kind,'amount',amount,'currency',currency));
exception when unique_violation then return 'conflict';
end
$$;

create or replace function app_private.gateway_session_result(a app_private.payment_attempts, payload jsonb) returns text
language plpgsql set search_path='' as $$
declare provider_result text:=payload->>'result'; result text; session_id uuid:=(payload->>'sessionId')::uuid;
begin
  if a.initiation not in ('sent','uncertain','ready') then return 'invalid'; end if;
  if a.provider='hotpay' then
    if provider_result='redirect_ready' then
      update app_private.payment_attempts set initiation='ready',hotpay_checkout_url=payload->>'checkoutUrl'
        where id=a.id and payload->>'checkoutUrl' is not null and initiation in ('sent','uncertain');
      return case when found then 'redirect_ready' else 'invalid' end;
    end if;
    update app_private.payment_attempts set initiation='uncertain' where id=a.id and initiation='sent';
    return 'network';
  end if;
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

create function app_private.hotpay_record_read(a app_private.payment_attempts, rows jsonb) returns text
language plpgsql set search_path='' as $$
declare
  payment_count integer;
  row_count integer;
  matching boolean;
begin
  if jsonb_typeof(rows) is distinct from 'array' or jsonb_array_length(rows)>16 then return 'invalid'; end if;
  if jsonb_array_length(rows)=0 then return 'not_found'; end if;
  with incoming as (
    select (r->>'reference')::uuid reference, r->>'paymentId' payment, r->>'rawStatus' raw_status, (r->>'amount')::bigint amount
    from jsonb_array_elements(rows) r
  ), recorded as (
    insert into app_private.hotpay_payment_observations(attempt_id,source,provider_reference,provider_payment,raw_status,amount_grosze)
    select a.id,'read',reference,payment,raw_status,amount from incoming on conflict do nothing
  )
  select count(distinct payment),count(*),
    bool_and(reference=a.provider_reference and amount=a.amount_grosze and (a.provider_payment is null or payment=a.provider_payment))
    into payment_count,row_count,matching from incoming;
  if payment_count>1 then return 'multiple'; end if;
  if matching is not true then return 'mismatch'; end if;
  if row_count>0 then return 'unclassified'; end if;
  return 'invalid';
exception when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then
  return 'invalid';
end
$$;
revoke all on function app_private.hotpay_record_read(app_private.payment_attempts,jsonb) from public,anon,authenticated;

create or replace function public.commerce_gateway_machine(operation text, raw text, issued bigint, signature text, account_id uuid)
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
  select g.gateway_key into secret from app_private.commerce_gateway_accounts g where g.id=account_id and g.environment='test';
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
    if attempt.provider='hotpay' and (payload->>'provider' is distinct from 'hotpay' or
      payload->>'environment' is distinct from 'test' or payload->>'accountId' is distinct from account_id::text) then
      return jsonb_build_object('result','invalid');
    end if;
    outcome:=app_private.gateway_record(attempt,payload);
    if outcome in ('conflict','mismatch','different_payment') or (attempt.provider='hotpay' and outcome='duplicate_payment') then
      update app_private.payment_reconciliation q set state='review',result='mismatch',last_checked_at=now(),lease=null,lease_until=null where q.attempt_id=target;
    elsif outcome in ('applied','ignored','duplicate','duplicate_payment','late_payment') and payload->>'type'<>'pending' then
      update app_private.payment_reconciliation q set state='complete',result=case when payload->>'type'='paid' then 'confirmed' else 'declined' end,
        last_checked_at=now(),lease=null,lease_until=null where q.attempt_id=target and (attempt.provider_session is not null or attempt.provider='hotpay') and q.state<>'review'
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
    if attempt.provider='hotpay' and payload->>'result'='observed' then
      outcome:=app_private.hotpay_record_read(attempt,payload->'transactions');
    elsif attempt.provider='local_gateway' and payload->>'result'='confirmed' then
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

create or replace function public.commerce_gateway_admin(operation text,target uuid default null) returns jsonb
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
    'provider',app_private.commerce_test_provider(),
    'lastNotification', (select max(e.received_at) from app_private.payment_events e where e.gateway_account is not null),
    'lastRead', (select max(q.last_checked_at) from app_private.payment_reconciliation q),
    'lastReadSuccess',(select max(q.last_checked_at) from app_private.payment_reconciliation q where q.result in ('confirmed','declined','pending','unclassified','multiple')),
    'pending',(select count(*) from app_private.payment_attempts a where a.gateway_account is not null and a.status='pending'),
    'mismatches',(select count(*) from app_private.payment_events e where e.gateway_account is not null and e.outcome in ('mismatch','different_payment')),
    'duplicates',(select count(*) from app_private.payment_events e where e.gateway_account is not null and e.outcome='duplicate_payment'),
    'late',(select count(*) from app_private.payment_events e where e.gateway_account is not null and e.outcome='late_payment'),
    'fulfillmentIssues',(select count(*) from app_private.orders o where o.fulfillment='needs_review' and exists(select 1 from app_private.payment_attempts a where a.order_id=o.id and a.gateway_account is not null)),
    'queued',(select count(*) from app_private.payment_reconciliation q where q.state='queued'),
    'oldest',(select min(q.created_at) from app_private.payment_reconciliation q where q.state='queued'),
    'review',(select count(*) from app_private.payment_reconciliation q where q.state='review'),
    'events',coalesce((select jsonb_agg(to_jsonb(row) order by row.received_at desc) from (
      select e.provider,e.event_type,e.outcome,e.received_at,e.amount_grosze,o.number,o.id as order_id from app_private.payment_events e
      join app_private.orders o on o.id=e.order_id where e.gateway_account is not null order by e.received_at desc,e.event_id limit 20) row),'[]'),
    'queue',coalesce((select jsonb_agg(to_jsonb(row) order by row.created_at desc) from (
      select a.provider,q.attempt_id,q.created_at,q.state,q.tries,q.result,q.last_checked_at,q.available_at,o.number,o.id as order_id
      from app_private.payment_reconciliation q join app_private.payment_attempts a on a.id=q.attempt_id join app_private.orders o on o.id=a.order_id
      order by case q.state when 'review' then 0 when 'queued' then 1 else 2 end,q.created_at desc,q.attempt_id limit 25) row),'[]')
  ) into data;
  return data;
end
$$;
