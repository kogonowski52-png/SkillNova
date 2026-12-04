-- Finance evaluates confirmed test events. Never dispatch to a payment provider.
create view app_private.finance_payments as
select e.provider,e.event_id,e.order_id,e.attempt_id,e.gateway_account,e.environment,
  coalesce(e.provider_payment,a.provider_session,e.event_id::text) as external_id,
  e.amount_grosze,e.currency,e.outcome,e.received_at
from app_private.payment_events e
join app_private.payment_attempts a on (a.id,a.order_id)=(e.attempt_id,e.order_id)
join app_private.orders o on o.id=e.order_id
where e.environment='test' and o.environment='test' and e.event_type='paid' and e.currency='PLN'
and e.outcome in ('applied','late_payment','duplicate_payment','different_payment');

create sequence app_private.finance_document_number;
create sequence app_private.finance_claim_number;

create table app_private.finance_seller_profiles (
  id uuid primary key default gen_random_uuid(),
  revision integer not null unique check(revision>0),
  label text not null check(length(label) between 2 and 120),
  billing_note text not null check(length(billing_note) between 2 and 250),
  environment text not null default 'test' check(environment='test'),
  created_at timestamptz not null default now()
);
create table app_private.finance_policies (
  id uuid primary key default gen_random_uuid(),
  kind text not null check(kind in ('complaint','withdrawal','payment','duplicate','document','refund','retention','sales_pause')),
  revision integer not null check(revision>0),
  response_days integer check(response_days between 1 and 365),
  description text not null check(length(description) between 8 and 600),
  approved_at timestamptz,
  actor uuid,
  created_at timestamptz not null default now(),
  unique(kind,revision)
);
create table app_private.customer_claims (
  id uuid primary key default gen_random_uuid(),
  number bigint not null unique default nextval('app_private.finance_claim_number'),
  order_id uuid not null references app_private.orders,
  item_id uuid,
  kind text not null check(kind in ('complaint','withdrawal','payment','duplicate','document','refund')),
  channel text not null check(channel in ('portal','email','phone','letter','other')),
  description text not null check(length(description) between 8 and 3000),
  policy_id uuid references app_private.finance_policies,
  received_at timestamptz not null default now(),
  due_at date,
  status text not null default 'open' check(status in ('open','review','answered','closed')),
  assignee uuid,
  request_key uuid not null,
  created_by uuid not null,
  unique(order_id,request_key),
  unique(id,order_id),
  foreign key(order_id,item_id) references app_private.order_items(order_id,id)
);
create index customer_claims_order on app_private.customer_claims(order_id,received_at desc);
create table app_private.customer_claim_events (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references app_private.customer_claims,
  kind text not null check(kind in ('received','message','reply','draft','assignment','closed')),
  body text not null check(length(body) between 3 and 3000),
  actor uuid not null,
  recorded_at timestamptz not null default now()
);
create index customer_claim_events_thread on app_private.customer_claim_events(claim_id,recorded_at);

create table app_private.payment_refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references app_private.orders,
  provider text not null,
  payment_event_id uuid not null,
  gateway_account uuid,
  external_payment text not null,
  environment text not null default 'test' check(environment='test'),
  currency text not null default 'PLN' check(currency='PLN'),
  amount_grosze bigint not null check(amount_grosze between 1 and 25769803764),
  reason text not null check(length(reason) between 8 and 600),
  claim_id uuid,
  status text not null default 'requested' check(status in ('requested','review','queued','sent','uncertain','pending','completed','rejected','failed','needs_review')),
  request_key uuid not null,
  request_hash text not null,
  requested_by uuid not null,
  approved_by uuid,
  requested_at timestamptz not null default now(),
  approved_at timestamptz,
  finalized_at timestamptz,
  unique(order_id,request_key),
  unique(id,order_id),
  foreign key(provider,payment_event_id) references app_private.payment_events(provider,event_id),
  foreign key(claim_id,order_id) references app_private.customer_claims(id,order_id),
  check(approved_by is null or approved_by<>requested_by)
);
create index payment_refunds_balance on app_private.payment_refunds(provider,payment_event_id,status);
create table app_private.refund_allocations (
  refund_id uuid not null,
  order_id uuid not null,
  item_id uuid not null,
  amount_grosze bigint not null check(amount_grosze>0),
  revoke_access boolean not null,
  primary key(refund_id,item_id),
  foreign key(refund_id,order_id) references app_private.payment_refunds(id,order_id),
  foreign key(order_id,item_id) references app_private.order_items(order_id,id)
);
create index refund_allocations_order on app_private.refund_allocations(order_id,item_id);
create table app_private.refund_events (
  id uuid primary key default gen_random_uuid(),
  refund_id uuid not null references app_private.payment_refunds,
  status text not null,
  actor uuid,
  note text not null,
  recorded_at timestamptz not null default now()
);
create index refund_events_history on app_private.refund_events(refund_id,recorded_at);
create table app_private.refund_jobs (
  refund_id uuid primary key references app_private.payment_refunds,
  scenario text not null check(scenario in ('success','failed','uncertain')),
  stage text not null default 'dispatch' check(stage in ('dispatch','confirm','observe','wait','done')),
  next_at timestamptz not null default now(),
  dispatched_at timestamptz,
  check(dispatched_at is not null or stage='dispatch')
);

create table app_private.sales_documents (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references app_private.orders,
  refund_id uuid,
  kind text not null check(kind in ('order','contract','payment','refund','bill_sample','invoice_sample','correction')),
  number bigint not null unique default nextval('app_private.finance_document_number'),
  version integer not null default 1,
  environment text not null default 'test' check(environment='test'),
  original_id uuid,
  request_key uuid not null,
  issued_at timestamptz not null default now(),
  actor uuid,
  snapshot jsonb not null,
  unique(order_id,request_key),
  unique(id,order_id),
  foreign key(refund_id,order_id) references app_private.payment_refunds(id,order_id),
  foreign key(original_id,order_id) references app_private.sales_documents(id,order_id)
);
create unique index sales_document_automatic on app_private.sales_documents(order_id,kind) where kind in ('order','contract','payment');
create unique index sales_document_refund on app_private.sales_documents(refund_id) where kind='refund';
create table app_private.document_corrections (
  id uuid primary key references app_private.sales_documents,
  original_id uuid not null references app_private.sales_documents,
  reason text not null check(length(reason) between 8 and 600)
);
create table app_private.document_requests (
  claim_id uuid primary key references app_private.customer_claims,
  customer_type text not null default 'consumer' check(customer_type in ('consumer','business')),
  requested_kind text not null check(requested_kind in ('order','contract','payment','bill_sample','invoice_sample')),
  fulfilled_by uuid references app_private.sales_documents
);

create table app_private.sales_register (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references app_private.orders,
  document_id uuid,
  correction_of uuid references app_private.sales_register,
  kind text not null check(kind in ('accrued','outside','correction')),
  amount_grosze bigint not null check(amount_grosze<>0 and abs(amount_grosze)<=25769803764),
  effective_on date not null,
  evidence text not null check(length(evidence) between 8 and 250),
  actor uuid not null,
  created_at timestamptz not null default now(),
  foreign key(document_id,order_id) references app_private.sales_documents(id,order_id),
  check((kind='correction')=(correction_of is not null)),
  check(kind='correction' or amount_grosze>0),
  check(kind<>'accrued' or order_id is not null),
  check(kind<>'outside' or order_id is null),
  check(document_id is null or order_id is not null)
);
create unique index sales_register_order_once on app_private.sales_register(order_id) where kind='accrued';
create table app_private.expense_register (
  id uuid primary key default gen_random_uuid(),
  category text not null check(category in ('hosting','domain','marketing','fee','software','materials','license','review','other')),
  effective_on date not null,
  amount_grosze bigint not null check(amount_grosze between 1 and 25769803764),
  description text not null check(length(description) between 8 and 250),
  evidence text not null check(length(evidence) between 3 and 250),
  actor uuid not null,
  verified_by uuid,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create table app_private.settlement_batches (
  id uuid primary key default gen_random_uuid(),
  provider text not null check(provider in ('simulator','local_gateway','hotpay')),
  gateway_account uuid,
  environment text not null default 'test' check(environment='test'),
  fingerprint text not null unique,
  opening_grosze bigint not null check(abs(opening_grosze)<=25769803764),
  actor uuid not null,
  created_at timestamptz not null default now()
);
create table app_private.settlement_entries (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references app_private.settlement_batches,
  reference text not null check(length(reference) between 1 and 128),
  kind text not null check(kind in ('payment','refund','fee','payout','correction')),
  amount_grosze bigint not null check(amount_grosze<>0 and abs(amount_grosze)<=25769803764),
  effective_on date not null,
  payment_provider text,
  payment_event_id uuid,
  match text not null check(match in ('matched','missing','amount','manual','duplicate')),
  unique(batch_id,kind,reference),
  foreign key(payment_provider,payment_event_id) references app_private.payment_events(provider,event_id)
);
create table app_private.financial_entries (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references app_private.orders,
  provider text,
  payment_event_id uuid,
  refund_id uuid unique references app_private.payment_refunds,
  settlement_entry_id uuid unique references app_private.settlement_entries,
  gateway_account uuid,
  environment text not null default 'test' check(environment='test'),
  kind text not null check(kind in ('refund','fee','payout')),
  amount_grosze bigint not null check(amount_grosze>0),
  effective_on date not null,
  created_at timestamptz not null default now(),
  foreign key(provider,payment_event_id) references app_private.payment_events(provider,event_id)
);

alter table app_private.notification_outbox drop constraint notification_outbox_order_id_kind_key;
alter table app_private.notification_outbox drop constraint notification_outbox_kind_check;
alter table app_private.notification_outbox add column finance_key uuid;
alter table app_private.notification_outbox add constraint notification_outbox_kind_check check(
  (finance_key is null and kind in ('received','paid','access','failed','fulfillment_issue')) or
  (finance_key is not null and kind in ('claim_received','withdrawal_received','claim_reply','refund_requested','refund_approved','refund_completed','refund_problem','document_issued','document_corrected'))
);
create unique index notification_outbox_original on app_private.notification_outbox(order_id,kind) where finance_key is null;
create unique index notification_outbox_finance on app_private.notification_outbox(finance_key,kind) where finance_key is not null;

do $$
declare relation text;
begin
  foreach relation in array array['finance_seller_profiles','finance_policies','customer_claims','customer_claim_events','payment_refunds',
    'refund_allocations','refund_events','refund_jobs','sales_documents','document_corrections','document_requests','sales_register',
    'expense_register','settlement_batches','settlement_entries','financial_entries'] loop
    execute format('alter table app_private.%I enable row level security',relation);
    execute format('revoke all on app_private.%I from public,anon,authenticated',relation);
  end loop;
end
$$;
revoke all on app_private.finance_payments from public,anon,authenticated;
revoke all on sequence app_private.finance_document_number,app_private.finance_claim_number from public,anon,authenticated;
