-- No credentials, legal text or sellable products are provisioned by this migration.
create table app_private.commerce_test_config (
  singleton boolean primary key default true check(singleton),
  machine_key text not null check(machine_key ~ '^[0-9a-f]{64}$')
);
create table app_private.commerce_test_products (
  product_id text primary key references public.products,
  access_days integer check(access_days between 1 and 3650),
  check(product_id ~ '^test-commerce-[a-z0-9-]{1,60}$')
);
create table app_private.commerce_documents (
  kind text not null check(kind in ('terms','delivery','commencement','withdrawal','marketing')),
  version text not null check(length(version) between 1 and 60),
  title text not null check(length(title) between 1 and 160),
  body text not null check(length(body) between 1 and 16000),
  environment text not null check(environment in ('test','production')),
  active boolean not null default false,
  approved_at timestamptz,
  primary key(environment,kind,version),
  check(environment='test' or not active or approved_at is not null)
);
create unique index commerce_document_active on app_private.commerce_documents(environment,kind) where active;

create table app_private.carts (
  user_id uuid primary key references auth.users on delete cascade,
  revision bigint not null default 0,
  updated_at timestamptz not null default now()
);
create table app_private.cart_items (
  user_id uuid not null references app_private.carts on delete cascade,
  product_id text not null references public.products,
  seen_price integer not null check(seen_price>0),
  added_at timestamptz not null default now(),
  primary key(user_id,product_id)
);

create sequence app_private.commerce_order_number;
create table app_private.orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  buyer_id uuid references auth.users on delete set null,
  buyer_email text check(length(buyer_email)<=254),
  idempotency_key uuid not null,
  request_hash text not null check(request_hash ~ '^[0-9a-f]{64}$'),
  quote_hash text not null check(quote_hash ~ '^[0-9a-f]{64}$'),
  environment text not null check(environment in ('test','production')),
  currency text not null default 'PLN' check(currency='PLN'),
  subtotal_grosze bigint not null check(subtotal_grosze>0),
  discount_grosze bigint not null default 0 check(discount_grosze>=0 and discount_grosze<subtotal_grosze),
  total_grosze bigint generated always as (subtotal_grosze-discount_grosze) stored,
  status text not null default 'pending' check(status in ('pending','failed','cancelled','expired','paid')),
  fulfillment text not null default 'not_started' check(fulfillment in ('not_started','pending','fulfilled','needs_review')),
  review_reason text check(review_reason in ('payment_mismatch','late_payment','duplicate_payment','fulfillment_error')),
  paid_at timestamptz,
  fulfilled_at timestamptz,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now()+interval '30 minutes'),
  unique(buyer_id,idempotency_key),
  check(expires_at>created_at),
  check((status='paid')=(paid_at is not null)),
  check((fulfillment='fulfilled')=(fulfilled_at is not null)),
  check(fulfillment='not_started' or status='paid')
);
create index orders_buyer_time on app_private.orders(buyer_id,created_at desc,id);
create index orders_environment_time on app_private.orders(environment,created_at desc,id);
create index orders_expiry on app_private.orders(environment,expires_at) where status in ('pending','failed');
create index orders_review on app_private.orders(environment,created_at desc) where review_reason is not null;

create table app_private.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references app_private.orders,
  product_id text not null references public.products,
  price_id bigint not null references public.prices,
  title text not null,
  category text not null,
  amount_grosze integer not null check(amount_grosze>0),
  access_days integer check(access_days between 1 and 3650),
  update_policy text not null check(update_policy in ('current_release')),
  unique(order_id,product_id),
  unique(order_id,id)
);
create index order_items_product on app_private.order_items(product_id,order_id);
create table app_private.order_item_courses (
  order_id uuid not null,
  item_id uuid not null,
  course_id text not null,
  course_version text not null,
  slug text not null,
  title text not null,
  materials jsonb not null,
  primary key(order_id,course_id),
  foreign key(order_id,item_id) references app_private.order_items(order_id,id),
  foreign key(course_id,course_version) references public.course_versions
);

create table app_private.payment_attempts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references app_private.orders,
  request_key uuid not null,
  provider text not null check(provider='simulator'),
  provider_session text not null,
  method text not null check(method in ('blik','transfer','card')),
  status text not null default 'pending' check(status in ('pending','failed','cancelled','expired','paid')),
  amount_grosze bigint not null check(amount_grosze>0),
  currency text not null check(currency='PLN'),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  unique(order_id,request_key), unique(provider,provider_session), unique(order_id,id),
  check((status='paid')=(paid_at is not null))
);
create index payment_attempts_order on app_private.payment_attempts(order_id,created_at desc);
create table app_private.payment_events (
  provider text not null,
  event_id uuid not null,
  order_id uuid not null,
  attempt_id uuid not null,
  event_type text not null check(event_type in ('paid','failed','cancelled','expired')),
  amount_grosze bigint not null check(amount_grosze>0),
  currency text not null check(currency ~ '^[A-Z]{3}$'),
  environment text not null check(environment='test'),
  payload_hash text not null check(payload_hash ~ '^[0-9a-f]{64}$'),
  received_at timestamptz not null default now(),
  outcome text not null check(outcome in ('applied','ignored','mismatch','duplicate_payment','late_payment')),
  primary key(provider,event_id),
  foreign key(order_id,attempt_id) references app_private.payment_attempts(order_id,id)
);
create index payment_events_order on app_private.payment_events(order_id,received_at,event_id);

create table app_private.fulfillment_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references app_private.orders,
  outcome text not null check(outcome in ('queued','granted','failed','retry_requested')),
  created_at timestamptz not null default now()
);
create index fulfillment_events_order on app_private.fulfillment_events(order_id,id);
create unique index fulfillment_one_grant on app_private.fulfillment_events(order_id) where outcome='granted';
create table app_private.order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references app_private.orders,
  status text not null,
  fulfillment text not null,
  review_reason text,
  created_at timestamptz not null default now()
);
create index order_status_history_order on app_private.order_status_history(order_id,id);
create table app_private.order_legal_acceptances (
  order_id uuid not null references app_private.orders,
  kind text not null,
  version text not null,
  title text not null,
  body text not null,
  accepted boolean not null,
  recorded_at timestamptz not null default now(),
  primary key(order_id,kind),
  check(kind in ('terms','delivery','commencement','withdrawal','marketing') and (kind='marketing' or accepted))
);

create table app_private.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references app_private.orders,
  kind text not null check(kind in ('received','paid','access','failed','fulfillment_issue')),
  created_at timestamptz not null default now(),
  next_at timestamptz not null default now(),
  lease uuid,
  leased_until timestamptz,
  attempts integer not null default 0,
  sent_at timestamptz,
  unique(order_id,kind),
  check((lease is null)=(leased_until is null))
);
create index notification_outbox_ready on app_private.notification_outbox(next_at,created_at) where sent_at is null;
create table app_private.commerce_rate (
  user_id uuid not null references auth.users on delete cascade,
  scope text not null,
  period bigint not null,
  hits integer not null,
  primary key(user_id,scope)
);

create function app_private.commerce_history() returns trigger
language plpgsql set search_path='' as $$
begin
  if tg_op='INSERT' or (old.status,old.fulfillment,old.review_reason) is distinct from (new.status,new.fulfillment,new.review_reason) then
    insert into app_private.order_status_history(order_id,status,fulfillment,review_reason)
    values(new.id,new.status,new.fulfillment,new.review_reason);
  end if;
  return new;
end
$$;
create trigger commerce_history after insert or update on app_private.orders
for each row execute function app_private.commerce_history();

do $$
declare name text;
begin
  foreach name in array array['commerce_test_config','commerce_test_products','commerce_documents','carts','cart_items','orders','order_items','order_item_courses','payment_attempts','payment_events','fulfillment_events','order_status_history','order_legal_acceptances','notification_outbox','commerce_rate']
  loop
    execute format('alter table app_private.%I enable row level security',name);
    execute format('revoke all on app_private.%I from public, anon, authenticated',name);
  end loop;
end
$$;
revoke all on sequence app_private.commerce_order_number from public, anon, authenticated;
revoke all on function app_private.commerce_history() from public, anon, authenticated;
