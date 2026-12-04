-- This release permits an isolated lab channel. There is deliberately no live or vendor channel.
create table app_private.commerce_gateway_accounts (
  id uuid primary key,
  singleton boolean not null unique default true check(singleton),
  provider text not null default 'local_gateway' check(provider='local_gateway'),
  environment text not null default 'test' check(environment='test'),
  currency text not null default 'PLN' check(currency='PLN'),
  gateway_key text not null check(gateway_key ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  unique(id,provider,environment)
);
alter table app_private.commerce_gateway_accounts enable row level security;
revoke all on app_private.commerce_gateway_accounts from public,anon,authenticated;

alter table app_private.payment_attempts
  drop constraint payment_attempts_provider_check,
  alter column provider_session drop not null,
  add column gateway_account uuid,
  add column gateway_environment text not null default 'test' check(gateway_environment='test'),
  add column provider_reference uuid,
  add column provider_payment uuid,
  add column initiation text not null default 'ready' check(initiation in ('reserved','sent','ready','uncertain','rejected')),
  add foreign key(gateway_account,provider,gateway_environment) references app_private.commerce_gateway_accounts(id,provider,environment),
  add constraint commerce_attempt_provider_scope check (
    (provider='simulator' and gateway_account is null and provider_reference is null and provider_payment is null and provider_session is not null and initiation='ready') or
    (provider='local_gateway' and gateway_account is not null and provider_reference is not null and method in ('blik','transfer') and simulated_at is null and simulated_event is null)
  ),
  add unique(gateway_account,provider_reference),
  add unique(gateway_account,provider_payment),
  add unique(order_id,id,provider);
create index payment_attempt_gateway_status on app_private.payment_attempts(gateway_account,status,created_at) where gateway_account is not null;

alter table app_private.payment_events
  drop constraint payment_events_event_type_check,
  add column gateway_account uuid,
  add column provider_payment uuid,
  add foreign key(order_id,attempt_id,provider) references app_private.payment_attempts(order_id,id,provider),
  add foreign key(gateway_account,provider,environment) references app_private.commerce_gateway_accounts(id,provider,environment),
  add constraint commerce_event_provider_scope check (
    (provider='simulator' and gateway_account is null and provider_payment is null and event_type in ('paid','failed','cancelled','expired')) or
    (provider='local_gateway' and gateway_account is not null and provider_payment is not null and event_type in ('pending','paid','failed','cancelled','expired'))
  );
create index payment_events_gateway_latest on app_private.payment_events(gateway_account,received_at desc) where gateway_account is not null;

create table app_private.payment_reconciliation (
  attempt_id uuid primary key references app_private.payment_attempts,
  created_at timestamptz not null default now(),
  available_at timestamptz not null default now(),
  last_checked_at timestamptz,
  tries integer not null default 0 check(tries between 0 and 8),
  lease uuid,
  lease_until timestamptz,
  state text not null default 'queued' check(state in ('queued','complete','review')),
  result text check(result in ('pending','confirmed','declined','not_found','network','mismatch','invalid','market_expired')),
  check((lease is null)=(lease_until is null)),
  check(state='queued' or lease is null)
);
create index reconciliation_due on app_private.payment_reconciliation(available_at,created_at) where state='queued';
alter table app_private.payment_reconciliation enable row level security;
revoke all on app_private.payment_reconciliation from public,anon,authenticated;

create function app_private.commerce_test_provider() returns text
language sql stable set search_path='' as $$
  select case when exists(select 1 from app_private.commerce_gateway_accounts) then 'local_gateway' else 'simulator' end
$$;

create function app_private.gateway_attempt_state(a app_private.payment_attempts) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object('id',a.id,'orderId',a.order_id,'accountId',a.gateway_account,'reference',a.provider_reference,
    'providerSession',a.provider_session,'paymentId',a.provider_payment,'amount',a.amount_grosze,'method',a.method,
    'initiation',a.initiation,'status',a.status)
$$;

create function app_private.gateway_order_ready(o app_private.orders) returns boolean
language sql stable set search_path='' as $$
  select exists(select 1 from app_private.order_items where order_id=o.id) and not exists(
    select 1 from app_private.order_items i cross join lateral (select app_private.commerce_product(i.product_id,null) item offset 0) p
    where i.order_id=o.id and (p.item is null or (p.item->>'priceId')::bigint<>i.price_id or (p.item->>'amount')::integer<>i.amount_grosze
      or (select jsonb_agg(jsonb_build_array(c->>'id',c->>'version') order by c->>'id') from jsonb_array_elements(p.item->'courses') c)
      is distinct from (select jsonb_agg(jsonb_build_array(c.course_id,c.course_version) order by c.course_id) from app_private.order_item_courses c where (c.order_id,c.item_id)=(o.id,i.id)))
  ) and not exists(select 1 from app_private.commerce_documents d where d.environment='test' and d.active and d.kind<>'marketing'
    and not exists(select 1 from app_private.order_legal_acceptances l where (l.order_id,l.kind,l.version,l.body)=(o.id,d.kind,d.version,d.body)))
    and (select count(*) from app_private.commerce_documents d where d.environment='test' and d.active and d.kind<>'marketing')=4

$$;

create function public.commerce_gateway_customer(operation text, target uuid, account_id uuid, request_key uuid default null, selected_method text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  buyer uuid:=app_private.assessment_user();
  o app_private.orders;
  a app_private.payment_attempts;
begin
  if buyer is null or not app_private.commerce_enabled() or not exists(select 1 from app_private.commerce_gateway_accounts g where g.id=account_id) then return null; end if;
  if operation='lookup' then
    return (select app_private.gateway_attempt_state(p) from app_private.payment_attempts p join app_private.orders s on s.id=p.order_id
      where (p.id,p.gateway_account,s.buyer_id,s.environment)=(target,account_id,buyer,'test'));
  end if;
  if operation<>'begin' or request_key is null or selected_method is null or selected_method not in ('blik','transfer') then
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
    values(o.id,request_key,'local_gateway',selected_method,o.total_grosze,o.currency,account_id,gen_random_uuid(),'reserved') returning * into a;
  update app_private.orders set status='pending' where id=o.id and status='failed';
  return app_private.gateway_attempt_state(a);
end
$$;

create or replace function public.commerce_payment(operation text, target uuid, request_key uuid default null, selected_method text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare buyer uuid:=app_private.assessment_user(); o app_private.orders; a app_private.payment_attempts; attempt_id uuid;
begin
  if buyer is null or not app_private.commerce_enabled() then raise exception 'commerce_forbidden' using errcode='42501'; end if;
  if not app_private.commerce_rate_limit(buyer,'payment',28) then return jsonb_build_object('error','rate'); end if;
  select * into o from app_private.orders where (id,buyer_id,environment)=(target,buyer,'test') for update;
  if not found then return null; end if;
  if operation='cancel' then
    if app_private.commerce_status(o) in ('pending','failed') then
      update app_private.orders set status='cancelled' where id=o.id;
    end if;
    return jsonb_build_object('id',o.id);
  end if;
  if app_private.commerce_test_provider()<>'simulator' then return jsonb_build_object('error','inactive'); end if;
  if operation<>'start' or request_key is null or selected_method is null or selected_method not in ('blik','transfer','card') then
    return jsonb_build_object('error','input');
  end if;
  select * into a from app_private.payment_attempts p where p.order_id=o.id and p.request_key=commerce_payment.request_key;
  if found then
    if a.method<>selected_method then return jsonb_build_object('error','idempotency'); end if;
    return jsonb_build_object('id',a.id,'providerSession',a.provider_session,'amount',a.amount_grosze);
  end if;
  if app_private.commerce_status(o) not in ('pending','failed') then return jsonb_build_object('error','inactive'); end if;
  if (select count(*) from app_private.payment_attempts where order_id=o.id)>=8 then return jsonb_build_object('error','attempts'); end if;
  attempt_id:=gen_random_uuid();
  insert into app_private.payment_attempts(id,order_id,request_key,provider,provider_session,method,amount_grosze,currency)
    values(attempt_id,o.id,request_key,'simulator',attempt_id::text,selected_method,o.total_grosze,o.currency) returning * into a;
  update app_private.orders set status='pending' where id=o.id and status='failed';
  return jsonb_build_object('id',a.id,'providerSession',a.provider_session,'amount',a.amount_grosze);
end
$$;

create function app_private.commerce_apply_payment(event jsonb) returns text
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
  payment_id uuid:=(event->>'paymentId')::uuid;
  reference_id uuid:=(event->>'reference')::uuid;
  digest text:=app_private.commerce_digest(event::text);
  o app_private.orders;
  a app_private.payment_attempts;
  outcome text;
  prior_digest text;
begin
  if not app_private.commerce_enabled() or event->>'environment' is distinct from 'test' or source is distinct from app_private.commerce_test_provider()
    or kind is null or kind not in ('paid','failed','cancelled','expired','pending') or (source='simulator' and kind='pending') or amount is null or amount<=0
    or currency is null or currency !~ '^[A-Z]{3}$' or callback_id is null or order_id is null or attempt_id is null then return 'invalid'; end if;
  select * into o from app_private.orders where id=order_id and environment='test' for update;
  if not found then return 'invalid'; end if;
  select * into a from app_private.payment_attempts p where (p.id,p.order_id,p.provider)=(attempt_id,o.id,source) for update;
  if not found then return 'invalid'; end if;
  if source='simulator' then
    if a.provider_session is distinct from event->>'sessionId' then return 'invalid'; end if;
  elsif account_id is null or payment_id is null or reference_id is null or a.gateway_account is distinct from account_id
    or a.provider_reference is distinct from reference_id or a.initiation in ('reserved','rejected') then return 'invalid';
  elsif a.provider_payment is not null and a.provider_payment<>payment_id then return 'conflict';
  end if;
  if amount<>o.total_grosze or amount<>a.amount_grosze or currency<>o.currency or currency<>a.currency then outcome:='mismatch';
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
  if source='local_gateway' then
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

create or replace function app_private.commerce_apply_event(event jsonb) returns text
language sql set search_path='' as $$
  select case when event->>'provider'='simulator' then app_private.commerce_apply_payment(event) else 'invalid' end
$$;

revoke all on function app_private.gateway_order_ready(app_private.orders),app_private.commerce_apply_payment(jsonb) from public,anon,authenticated;
revoke all on function app_private.commerce_test_provider(),app_private.gateway_attempt_state(app_private.payment_attempts),
  public.commerce_gateway_customer(text,uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.commerce_gateway_customer(text,uuid,uuid,uuid,text) to authenticated;
