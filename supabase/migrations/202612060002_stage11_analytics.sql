create table app_private.analytics_local_events (
  nonce uuid primary key,
  event text not null check(event in ('page_view','view_item_list','view_item','view_cart','add_to_cart','remove_from_cart','begin_checkout')),
  path text not null check(length(path)<=120 and path~'^/([a-z0-9-]+/){0,2}[a-z0-9-]*$'),
  recorded_at timestamptz not null default now()
);
create index analytics_local_events_time on app_private.analytics_local_events(recorded_at);
alter table app_private.analytics_local_events enable row level security;
revoke all on app_private.analytics_local_events from public,anon,authenticated;

create function public.analytics_record_local(raw text, issued bigint, signature text) returns void
language plpgsql security definer set search_path='' as $$
declare
  private_key text;
  epoch_now bigint:=floor(extract(epoch from statement_timestamp()));
  payload jsonb;
begin
  select machine_key into private_key from app_private.commerce_test_config where singleton;
  if not app_private.commerce_enabled() or private_key is null
    or issued is null or issued not between epoch_now-60 and epoch_now+10
    or raw is null or octet_length(raw)>256
    or signature is null or signature !~ '^[0-9a-f]{64}$'
    or app_private.commerce_digest(signature)<>app_private.commerce_digest(encode(extensions.hmac(
      convert_to(concat_ws(E'\n','kursavio-analytics-v1',issued,raw),'UTF8'),
      decode(private_key,'hex'),'sha256'),'hex'))
      then raise exception 'analytics_forbidden' using errcode='42501'; end if;
  payload:=raw::jsonb;
  insert into app_private.analytics_local_events(nonce,event,path)
    values((payload->>'nonce')::uuid,payload->>'event',payload->>'path')
    on conflict(nonce) do nothing;
end
$$;
revoke all on function public.analytics_record_local(text,bigint,text) from public,anon,authenticated;
grant execute on function public.analytics_record_local(text,bigint,text) to anon;

create function public.analytics_local_report(days integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  period_end timestamptz:=statement_timestamp();
  duration interval:=make_interval(days=>case when days in (7,30,90) then days else 30 end);
begin
  perform app_private.admin_need('pricing',true);
  return (
    with periods(label, since, until) as (
      values ('current',period_end-duration,period_end),('previous',period_end-duration-duration,period_end-duration)
    ),
    orders as (
      select p.label,o.id,o.total_grosze,o.campaign_attribution
      from periods p join app_private.orders o on o.paid_at>=p.since and o.paid_at<p.until
      where o.environment='test' and o.status='paid'
    )
    select jsonb_object_agg(p.label,jsonb_build_object(
      'activity',coalesce((select jsonb_object_agg(event,total) from (
        select event,count(*) total from app_private.analytics_local_events
        where recorded_at>=p.since and recorded_at<p.until group by event
      ) a),'{}'::jsonb),
      'pages',coalesce((select jsonb_agg(to_jsonb(a) order by total desc,path) from (
        select path,count(*) total from app_private.analytics_local_events
        where event='page_view' and recorded_at>=p.since and recorded_at<p.until
        group by path order by total desc,path limit 12
      ) a),'[]'::jsonb),
      'orders',(select count(*) from orders o where o.label=p.label),
      'gross',(select coalesce(sum(total_grosze),0) from orders o where o.label=p.label),
      'products',coalesce((select jsonb_agg(to_jsonb(a) order by total desc,product) from (
        select i.product_id product,count(*) total from orders o
        join app_private.order_items i on i.order_id=o.id
        where o.label=p.label group by i.product_id order by total desc,product limit 12
      ) a),'[]'::jsonb)
    )) from periods p
  );
end
$$;
revoke all on function public.analytics_local_report(integer) from public,anon,authenticated;
grant execute on function public.analytics_local_report(integer) to authenticated;

-- Laboratory projection only. The order total excludes duplicate payments and overpayments.
create view app_private.analytics_test_conversions as
select 'purchase'::text event,'purchase:'||o.id::text event_id,o.number transaction_id,
  o.paid_at observed_at,o.currency,o.total_grosze amount_grosze,
  coalesce((select jsonb_agg(jsonb_build_object(
    'item_id',i.product_id,'price_grosze',i.amount_grosze,'quantity',1,
    'discount_grosze',coalesce(i.list_amount_grosze,i.amount_grosze)-i.amount_grosze
  ) order by i.product_id) from app_private.order_items i where i.order_id=o.id),'[]'::jsonb) items
from app_private.orders o where o.environment='test' and o.status='paid'
union all
select 'refund','refund:'||r.id::text,o.number,r.finalized_at,r.currency,r.amount_grosze,
  '[]'::jsonb
from app_private.payment_refunds r join app_private.orders o on o.id=r.order_id
where o.environment='test' and r.status='completed' and r.finalized_at is not null;
revoke all on app_private.analytics_test_conversions from public,anon,authenticated;
