\set ON_ERROR_STOP on
begin;
-- Run on the designated empty laboratory database. The transaction always rolls back.
do $$
begin
  if exists(select from app_private.analytics_local_events) or exists(select from app_private.orders) then
    raise exception 'Pomiar wymaga pustej bazy laboratoryjnej';
  end if;
end
$$;

insert into app_private.analytics_local_events(nonce,event,path,recorded_at)
select gen_random_uuid(),'page_view','/kursy/test-'||(g%1000)::text,
  now()-make_interval(days=>g%150, secs=>(g%86400)::double precision)
from generate_series(1,100000) g;
insert into app_private.orders(number,idempotency_key,request_hash,quote_hash,environment,subtotal_grosze,status,paid_at)
select 'ETAP11-PERF-'||g,gen_random_uuid(),repeat('0',64),repeat('1',64),'test',4900,'paid',
  now()-make_interval(days=>g%90)
from generate_series(1,10000) g;

explain (analyze,buffers)
select path,count(*) from app_private.analytics_local_events
where event='page_view' and recorded_at>=now()-interval '30 days'
group by path order by count(*) desc,path limit 12;
explain (analyze,buffers)
select count(*),sum(total_grosze) from app_private.orders
where environment='test' and status='paid' and paid_at>=now()-interval '30 days';
explain (analyze,buffers)
delete from app_private.analytics_local_events where recorded_at<now()-interval '90 days';
rollback;
