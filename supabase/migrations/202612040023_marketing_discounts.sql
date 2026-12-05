create table app_private.discount_rules (
  id uuid primary key default gen_random_uuid(),
  code text not null check(code ~ '^[A-Z0-9-]{4,44}$'),
  revision integer not null check(revision>0),
  mode text not null check(mode in ('percent','amount')),
  value integer not null check(value between 1 and 250000000 and (mode<>'percent' or value<100)),
  minimum integer not null default 0 check(minimum>=0),
  maximum integer check(maximum>0),
  starts_at timestamptz not null,
  ends_at timestamptz not null check(ends_at>starts_at),
  capacity integer not null check(capacity between 1 and 100000),
  customer_limit integer not null check(customer_limit between 1 and capacity),
  first_order boolean not null default false,
  buyer_id uuid references auth.users on delete set null,
  products text[] not null default '{}',
  excluded text[] not null default '{}',
  kinds text[] not null default '{}' check(kinds<@array['course','bundle','path','premium30','premium365']),
  category text references public.categories,
  visibility text not null default 'individual' check(visibility in ('individual','shared','public')),
  campaign_id uuid references app_private.marketing_campaigns,
  state text not null default 'draft' check(state in ('draft','active','archived')),
  created_by uuid references auth.users on delete set null,
  approved_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  unique(code,revision)
);
create unique index discount_code_active on app_private.discount_rules(code) where state='active';
create index discount_code_history on app_private.discount_rules(code,revision desc);
create table app_private.discount_uses (
  order_id uuid primary key references app_private.orders,
  rule_id uuid not null references app_private.discount_rules,
  code text not null,
  buyer_id uuid references auth.users on delete set null,
  expires_at timestamptz not null,
  amount integer not null check(amount>0)
);
create index discount_uses_quota on app_private.discount_uses(code,buyer_id,expires_at);
alter table app_private.carts add column discount_code text;
alter table app_private.carts add column campaign_attribution jsonb;
alter table app_private.orders add column campaign_attribution jsonb;
alter table app_private.order_items add column list_amount_grosze integer,
  add constraint order_item_discount_basis check(list_amount_grosze is null or list_amount_grosze>=amount_grosze);

create table app_private.offered_prices (
  id bigint generated always as identity primary key,
  product_id text not null references public.products,
  amount integer not null check(amount>0),
  observed_at timestamptz not null default now(),
  offered_until timestamptz check(offered_until is null or offered_until>observed_at),
  kind text not null check(kind in ('regular','public_code','promotion')),
  environment text not null check(environment in ('test','production')),
  evidence text not null check(length(evidence) between 8 and 600),
  campaign_id uuid references app_private.marketing_campaigns
);
create index offered_price_window on app_private.offered_prices(product_id,environment,observed_at);
alter table app_private.offered_prices enable row level security;
alter table app_private.discount_rules enable row level security;
alter table app_private.discount_uses enable row level security;
revoke all on app_private.offered_prices,app_private.discount_rules,app_private.discount_uses from public,anon,authenticated;

create function app_private.price_reference(target text, as_of timestamptz, lane text) returns jsonb
language sql stable set search_path='' as $$
  with history as (
    select * from app_private.offered_prices p where p.product_id=target and p.environment=lane and p.observed_at<as_of
  ), intervals as (
    select h.*,case when kind='regular' then least(offered_until,
      lead(observed_at) over(partition by kind order by observed_at,id)) else offered_until end as effective_end
    from history h
  ), covered as (
    select min(observed_at) first_offer from history
  )
  select jsonb_build_object('minimum',min(amount),'firstOffer',min(first_offer),'days',
    case when min(first_offer) is not null then least(30,ceil(extract(epoch from (as_of-min(first_offer)))/86400)) end)
  from intervals cross join covered
  where effective_end is null or effective_end>as_of-interval '30 days'
$$;

-- A late transfer is financial evidence. It does not consume an expired reservation.
create function app_private.discount_paid(target uuid) returns boolean
language sql stable set search_path='' as $$
  select exists(select 1 from app_private.payment_events e where e.order_id=target and e.environment='test'
    and e.event_type='paid' and e.outcome='applied')
$$;
revoke all on function app_private.discount_paid(uuid) from public,anon,authenticated;

create function app_private.marketing_discount(cart jsonb,buyer uuid,selected text) returns jsonb
language sql stable set search_path='' as $$
  with current_rule as (
    select d.* from app_private.discount_rules d
    cross join lateral (
      select count(*) n,count(*) filter(where u.buyer_id=buyer) mine
      from app_private.discount_uses u join app_private.orders o on o.id=u.order_id
      where u.code=d.code and ((o.status='paid' and app_private.discount_paid(o.id)) or (o.status in ('pending','failed') and u.expires_at>statement_timestamp()))
    ) used
    where d.code=selected and d.state='active' and d.starts_at<=statement_timestamp() and d.ends_at>statement_timestamp()
      and ((d.buyer_id is null and d.visibility<>'individual') or d.buyer_id=buyer) and used.n<d.capacity and used.mine<d.customer_limit
      and (cart->>'subtotal')::bigint>=d.minimum
      and (not d.first_order or not exists(select 1 from app_private.orders o where o.buyer_id=buyer
        and o.environment='test' and ((o.status='paid' and app_private.discount_paid(o.id)) or (o.status in ('pending','failed') and o.expires_at>statement_timestamp()))))
  ), eligible as (
    select item->>'id' id,(item->>'amount')::bigint gross
    from current_rule d cross join jsonb_array_elements(cart->'items') item
    join public.products p on p.id=item->>'id'
    left join public.courses c on c.id=p.course_id
    left join public.offers o on (o.kind,o.slug)=(p.offer_kind,p.offer_slug)
    where item->>'available'='true' and item->>'owned'='false'
      and (cardinality(d.products)=0 or p.id=any(d.products)) and p.id<>all(d.excluded)
      and (cardinality(d.kinds)=0 or item->>'kind'=any(d.kinds))
      and (d.category is null or d.category=coalesce(c.category_id,o.category_id))
  ), base as (
    select sum(gross)::bigint eligible_total,sum(gross-1)::bigint capacity from eligible
  ), scheme as (
    select d.id,d.code,d.revision,least(case when d.mode='percent' then (eligible_total*d.value+50)/100
      else d.value end,coalesce(d.maximum,2147483647),base.capacity) discount,eligible_total
    from current_rule d cross join base where eligible_total>0
  ), preliminary as (
    select e.id,e.gross,least(e.gross-1,(e.gross*s.discount)/s.eligible_total) allocated,
      (e.gross*s.discount)%s.eligible_total remainder
    from eligible e cross join scheme s where s.discount>0
  ), allocations as (
    select id,allocated+case when row_number() over(order by (allocated>=gross-1),remainder desc,id)
      <= (select discount from scheme)-sum(allocated) over() and allocated<gross-1 then 1 else 0 end amount
    from preliminary
  ), result as (
    select jsonb_object_agg(id,amount) lines,sum(amount) amount from allocations
  )
  select jsonb_build_object('rule',s.id,'code',s.code,'revision',s.revision,'amount',r.amount,
    'allocations',r.lines,'method','proportional-largest-remainder-v1')
  from scheme s cross join result r where r.amount>0
$$;

create function app_private.marketing_attribution(buyer uuid,data jsonb) returns jsonb
language sql stable set search_path='' as $$
  select case when exists(select 1 from app_private.marketing_contacts c join app_private.marketing_consents a on a.contact_id=c.id
    where c.user_id=buyer and c.status='active' and a.purpose='attribution' and a.confirmed_at is not null and a.withdrawn_at is null)
    then (select jsonb_object_agg(key,value) from jsonb_each_text(case when jsonb_typeof(data)='object' then data else '{}' end)
      where key in ('utm_source','utm_medium','utm_campaign','utm_content','utm_term','landing')
        and value~'^[a-zA-Z0-9][a-zA-Z0-9_-]{0,59}$') end
$$;

alter function app_private.commerce_cart_view(uuid) rename to commerce_cart_base;
create function app_private.commerce_cart_view(buyer uuid) returns jsonb
language sql stable set search_path='' as $$
  select b.cart||jsonb_build_object('discount',d.discount,'discountCode',c.discount_code,
    'total',(b.cart->>'subtotal')::bigint-coalesce((d.discount->>'amount')::bigint,0),'attribution',a.sources,
    'quote',app_private.commerce_digest(jsonb_build_array(b.cart->>'quote',c.discount_code,d.discount,a.sources)::text))
  from (select app_private.commerce_cart_base(buyer) cart offset 0)b
  left join app_private.carts c on c.user_id=buyer
  cross join lateral (select app_private.marketing_discount(b.cart,buyer,c.discount_code) discount offset 0)d
  cross join lateral (select app_private.marketing_attribution(buyer,c.campaign_attribution) sources offset 0)a
$$;

revoke all on function app_private.price_reference(text,timestamptz,text),app_private.marketing_discount(jsonb,uuid,text),
  app_private.marketing_attribution(uuid,jsonb),app_private.commerce_cart_view(uuid)
  from public,anon,authenticated;

create or replace function public.commerce_cart(operation text, payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  buyer uuid:=app_private.assessment_user();
  ref text:=payload->>'productId';
  cart jsonb;
  product jsonb;
  included jsonb;
  entry jsonb;
  placed app_private.orders;
  item_id uuid;
  request_hash text;
  request_key uuid;
  quote text:=payload->>'quote';
  changed boolean:=false;
  selected_code text;
  line_discount integer;
begin
  if buyer is null or not app_private.commerce_enabled() then raise exception 'commerce_forbidden' using errcode='42501'; end if;
  if operation='read' then return app_private.commerce_cart_view(buyer); end if;
  if octet_length(payload::text)>8192 or operation not in ('add','remove','merge','checkout','discount','attribution') then return jsonb_build_object('error','input'); end if;
  if not app_private.commerce_rate_limit(buyer,'cart',45) then return jsonb_build_object('error','rate'); end if;
  perform pg_advisory_xact_lock(hashtextextended('commerce-cart:'||buyer::text,0));
  insert into app_private.carts(user_id) values(buyer) on conflict do nothing;

  if operation='discount' then
    selected_code:=upper(btrim(coalesce(payload->>'code','')));
    if selected_code<>'' and selected_code !~ '^[A-Z0-9-]{4,44}$' then return jsonb_build_object('error','input'); end if;
    update app_private.carts set discount_code=nullif(selected_code,''),revision=revision+1,updated_at=now() where user_id=buyer;
    return app_private.commerce_cart_view(buyer);
  end if;
  if operation='attribution' then
    update app_private.carts set campaign_attribution=app_private.marketing_attribution(buyer,payload->'sources'),
      revision=revision+1,updated_at=now() where user_id=buyer;
    return app_private.commerce_cart_view(buyer);
  end if;

  if operation='checkout' then
    if not exists(select 1 from auth.users u where u.id=buyer and u.email ~* '^[a-z0-9._+%-]+@(example|kursavio)\.test$') then
      return jsonb_build_object('error','test_account');
    end if;
    if coalesce(payload->>'key','') !~ '^[0-9a-fA-F-]{36}$' or coalesce(quote,'') !~ '^[0-9a-f]{64}$'
      or payload->'terms' is distinct from 'true'::jsonb or payload->'delivery' is distinct from 'true'::jsonb
      or payload->'commencement' is distinct from 'true'::jsonb or payload->'withdrawal' is distinct from 'true'::jsonb
      or jsonb_typeof(payload->'marketing') is distinct from 'boolean' then return jsonb_build_object('error','acceptances'); end if;
    request_key:=(payload->>'key')::uuid;
    request_hash:=app_private.commerce_digest(jsonb_build_array(quote,payload->'marketing')::text);
    select * into placed from app_private.orders o where (o.buyer_id,o.idempotency_key)=(buyer,request_key);
    if found then
      if placed.request_hash<>request_hash then return jsonb_build_object('error','idempotency'); end if;
      return jsonb_build_object('id',placed.id,'duplicate',true);
    end if;
    -- Snapshot one authoritative read after taking the per-cart lock. Historical
    -- foreign keys keep purchased versions and prices available after this read.
    select c.discount_code into selected_code from app_private.carts c where c.user_id=buyer;
    if selected_code is not null then
      perform pg_advisory_xact_lock(hashtextextended('marketing-discount:'||selected_code,0));
    end if;
    cart:=app_private.commerce_cart_view(buyer);
    if cart->>'quote'<>quote then return jsonb_build_object('error','changed'); end if;
    if cart->'ready' is distinct from 'true'::jsonb then return jsonb_build_object('error','unavailable'); end if;

    if selected_code is not null and cart->'discount'='null'::jsonb then return jsonb_build_object('error','discount'); end if;

    insert into app_private.orders(number,buyer_id,buyer_email,idempotency_key,request_hash,quote_hash,environment,subtotal_grosze,discount_grosze,campaign_attribution)
    select 'TEST-KV-'||to_char(statement_timestamp() at time zone 'Europe/Warsaw','YYYY')||'-'||n::text,
      buyer,u.email,request_key,request_hash,quote,'test',(cart->>'subtotal')::bigint,coalesce((cart#>>'{discount,amount}')::integer,0),nullif(cart->'attribution','null'::jsonb)
      from auth.users u cross join nextval('app_private.commerce_order_number') n where u.id=buyer
    returning * into placed;
    if placed.discount_grosze>0 then
      insert into app_private.discount_uses(order_id,rule_id,code,buyer_id,expires_at,amount)
      values(placed.id,(cart#>>'{discount,rule}')::uuid,selected_code,buyer,placed.expires_at,placed.discount_grosze);
    end if;
    for product in select value from jsonb_array_elements(cart->'items') loop
      line_discount:=coalesce((cart->'discount'->'allocations'->>(product->>'id'))::integer,0);
      insert into app_private.order_items(order_id,product_id,price_id,title,category,amount_grosze,access_days,update_policy,product_kind,offer_snapshot,list_amount_grosze)
      values(placed.id,product->>'id',(product->>'priceId')::bigint,product->>'title',product->>'category',
        (product->>'amount')::integer-line_discount,(product->>'accessDays')::integer,product->>'updatePolicy',product->>'kind',nullif(product->'snapshot','null'::jsonb),(product->>'amount')::integer) returning id into item_id;
      for included in select value from jsonb_array_elements(product->'courses') loop
        insert into app_private.order_item_courses(order_id,item_id,course_id,course_version,slug,title,materials,position,required_assessment,required_quizzes)
        values(placed.id,item_id,included->>'id',included->>'version',included->>'slug',included->>'title',included->'materials',(included->>'position')::integer,(included->>'requiredAssessment')::uuid,
          array(select value::uuid from jsonb_array_elements_text(included->'requiredQuizzes')));
      end loop;
    end loop;
    insert into app_private.order_legal_acceptances(order_id,kind,version,title,body,accepted)
    select placed.id,d->>'kind',d->>'version',d->>'title',d->>'body',(d->>'kind'<>'marketing' or (payload->>'marketing')::boolean)
    from jsonb_array_elements(cart->'documents') d;
    insert into app_private.notification_outbox(order_id,kind) values(placed.id,'received');
    delete from app_private.cart_items where user_id=buyer;
    update app_private.carts set discount_code=null,campaign_attribution=null,revision=revision+1,updated_at=now() where user_id=buyer;
    return jsonb_build_object('id',placed.id);
  end if;

  if operation='remove' then
    delete from app_private.cart_items where (user_id,product_id)=(buyer,ref);
    changed:=found;
  else
    if operation='merge' and (jsonb_typeof(payload->'entries') is distinct from 'array' or jsonb_array_length(payload->'entries')>12) then
      return jsonb_build_object('error','input');
    end if;
    for entry in select value from jsonb_array_elements(case when operation='add' then jsonb_build_array(jsonb_build_object('id',ref)) else payload->'entries' end) loop
      ref:=entry->>'id';
      if coalesce(ref,'') !~ '^test-commerce-[a-z0-9-]{1,60}$' then continue; end if;
      product:=app_private.commerce_product(ref,buyer);
      if product is null and operation='add' then return jsonb_build_object('error','unavailable'); end if;
      if product->'owned'='true'::jsonb and operation='add' then return jsonb_build_object('error','owned'); end if;
      if (select count(*) from app_private.cart_items where user_id=buyer)>=12 then
        if operation='add' then return jsonb_build_object('error','full'); end if;
        exit;
      end if;
      -- Preserve a guest line when the offer became unavailable. Its last price is display-only.
      insert into app_private.cart_items(user_id,product_id,seen_price)
      select buyer,t.product_id,coalesce(case when entry->>'seenPrice' ~ '^[1-9][0-9]{0,8}$' then (entry->>'seenPrice')::integer end,
        (product->>'amount')::integer,1)
      from app_private.commerce_test_products t where t.product_id=ref
      on conflict do nothing;
      changed:=changed or found;
    end loop;
  end if;
  if changed then update app_private.carts set revision=revision+1,updated_at=now() where user_id=buyer; end if;
  return app_private.commerce_cart_view(buyer);
exception when invalid_text_representation then return jsonb_build_object('error','input');
end
$$;

create or replace function app_private.commerce_order_summary(o app_private.orders) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object('id',o.id,'number',o.number,'environment',o.environment,'createdAt',o.created_at,
    'expiresAt',o.expires_at,'status',app_private.commerce_status(o),'fulfillment',o.fulfillment,'review',o.review_reason,
    'subtotal',o.subtotal_grosze,'discountAmount',o.discount_grosze,'total',o.total_grosze,'paidAt',o.paid_at,'fulfilledAt',o.fulfilled_at,
    'latestAttempt',(select a.status from app_private.payment_attempts a where a.order_id=o.id order by a.created_at desc,a.id desc limit 1),
    'items',(select coalesce(jsonb_agg(jsonb_build_object('id',i.product_id,'priceId',i.price_id::text,'title',i.title,
      'amount',i.amount_grosze,'listAmount',coalesce(i.list_amount_grosze,i.amount_grosze),'discountAmount',coalesce(i.list_amount_grosze-i.amount_grosze,0),'accessDays',i.access_days,'category',i.category,'updatePolicy',i.update_policy,
      'kind',i.product_kind,'snapshot',i.offer_snapshot,
      'period',(select jsonb_build_object('startsAt',p.starts_at,'endsAt',p.ends_at,'renewed',p.renewed,'revokedAt',p.revoked_at)
        from app_private.premium_periods p where p.item_id=i.id),
      'courses',(select jsonb_agg(jsonb_build_object('id',c.course_id,'title',c.title,'slug',c.slug,
        'version',c.course_version,'materials',c.materials) order by c.position,c.course_id)
        from app_private.order_item_courses c where (c.order_id,c.item_id)=(o.id,i.id))) order by i.title,i.product_id),'[]'::jsonb)
      from app_private.order_items i where i.order_id=o.id))
$$;
