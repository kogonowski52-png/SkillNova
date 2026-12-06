alter table app_private.analytics_local_events
  drop constraint analytics_local_events_event_check,
  add constraint analytics_local_events_event_check
    check(event in ('page_view','view_item_list','view_item','view_cart','add_to_cart',
       'remove_from_cart','begin_checkout','select_item','add_payment_info','view_promotion',
       'select_promotion','sign_up','generate_lead')),
  add column visit_id uuid;
create index analytics_local_visits on app_private.analytics_local_events(visit_id,event,recorded_at)
  where visit_id is not null;

create or replace function public.analytics_record_local(raw text, issued bigint, signature text) returns void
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
  insert into app_private.analytics_local_events(nonce,event,path,visit_id)
    values((payload->>'nonce')::uuid,payload->>'event',payload->>'path',(payload->>'session')::uuid)
    on conflict(nonce) do nothing;
end
$$;

-- A visit qualifies only after a page view. The stages must occur in order
-- within the same visit and reporting period. Historical events have no visit id.
create function public.analytics_local_funnel(days integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform app_private.admin_need('pricing',true);
  return (
    with visits as (
      select visit_id,min(recorded_at) as entry from app_private.analytics_local_events
      where visit_id is not null and event='page_view'
        and recorded_at between statement_timestamp()
          - make_interval(days => case when days in (7,30,90) then days else 30 end) and statement_timestamp()
      group by visit_id
    )
    select jsonb_build_object('visits',count(*),'catalog',count(catalog.at),
      'item',count(item.at),'cart',count(cart.at),'checkout',count(checkout.at),
      'payment',count(payment.at))
    from visits
    cross join lateral (select min(recorded_at) at from app_private.analytics_local_events
      where visit_id=visits.visit_id and recorded_at<=statement_timestamp() and event='view_item_list' and recorded_at>=visits.entry) catalog
    cross join lateral (select min(recorded_at) at from app_private.analytics_local_events
      where visit_id=visits.visit_id and recorded_at<=statement_timestamp() and event='view_item' and recorded_at>=catalog.at) item
    cross join lateral (select min(recorded_at) at from app_private.analytics_local_events
      where visit_id=visits.visit_id and recorded_at<=statement_timestamp() and event='view_cart' and recorded_at>=item.at) cart
    cross join lateral (select min(recorded_at) at from app_private.analytics_local_events
      where visit_id=visits.visit_id and recorded_at<=statement_timestamp() and event='begin_checkout' and recorded_at>=cart.at) checkout
    cross join lateral (select min(recorded_at) at from app_private.analytics_local_events
      where visit_id=visits.visit_id and recorded_at<=statement_timestamp() and event='add_payment_info' and recorded_at>=checkout.at) payment
  );
end
$$;
revoke all on function public.analytics_local_funnel(integer) from public,anon,authenticated;
grant execute on function public.analytics_local_funnel(integer) to authenticated;

-- Manual, bounded maintenance in the isolated lab. No scheduler is installed.
create function app_private.analytics_prune_local(retention_days integer, batch_size integer) returns integer
language plpgsql set search_path='' as $$
declare removed integer;
begin
  if not app_private.commerce_enabled() or retention_days is null or retention_days not between 1 and 365
     or batch_size is null or batch_size not between 1 and 10000 then
    raise exception 'analytics_retention_invalid' using errcode='22023';
  end if;
  delete from app_private.analytics_local_events e where e.nonce in (
    select candidate.nonce from app_private.analytics_local_events candidate
    where recorded_at<statement_timestamp()-make_interval(days=>retention_days)
    order by recorded_at,nonce limit batch_size for update skip locked
  );
  get diagnostics removed=row_count;
  return removed;
end
$$;
revoke all on function app_private.analytics_prune_local(integer,integer) from public,anon,authenticated;
