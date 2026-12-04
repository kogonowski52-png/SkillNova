-- Run only against the isolated database after installing commerce fixtures.
begin;
do $$ begin
  if not app_private.commerce_enabled() then raise exception 'Wymagana lokalna baza z danymi testowymi'; end if;
end $$;
select set_config('request.jwt.claims', jsonb_build_object('role','authenticated','aal','aal2','sub',(
  select r.user_id from public.user_roles r join auth.users u on u.id=r.user_id
  where r.role in ('admin','superadmin') and u.email_confirmed_at is not null and split_part(u.email,'@',2)='example.test'
  order by r.user_id limit 1))::text,true) is not null;

insert into app_private.orders(number,buyer_id,idempotency_key,request_hash,quote_hash,environment,subtotal_grosze,status,fulfillment,created_at,expires_at,paid_at,fulfilled_at)
select 'BENCH-8A-'||g,case when g%20=0 then auth.uid() end,gen_random_uuid(),repeat('0',64),repeat('1',64),'test',2999,
  case when g%3=0 then 'paid' else 'pending' end,case when g%3=0 then 'fulfilled' else 'not_started' end,
  now()-g*interval '4 minutes',now()-g*interval '4 minutes'+interval '30 minutes',
  case when g%3=0 then now()-g*interval '4 minutes'+interval '1 minute' end,
  case when g%3=0 then now()-g*interval '4 minutes'+interval '2 minutes' end
from generate_series(1,5000) g;
insert into app_private.order_items(order_id,product_id,price_id,title,category,amount_grosze,update_policy)
select o.id,x.product_id,x.id,'Syntetyczny kurs wydajności','Arkusze',2999,'current_release' from app_private.orders o
cross join lateral (select * from public.prices p where p.product_id='test-commerce-arkusz' and ends_at is null limit 1) x
where o.number like 'BENCH-8A-%';
insert into app_private.payment_attempts(order_id,request_key,provider,provider_session,method,status,amount_grosze,currency,created_at,paid_at)
select id,gen_random_uuid(),'simulator',gen_random_uuid()::text,'blik','paid',total_grosze,'PLN',created_at,paid_at
from app_private.orders where number like 'BENCH-8A-%' and status='paid';

\echo 'Historia konta (15 z 250 zamówień)'
explain (analyze,buffers,timing off) select public.commerce_customer('orders',null,1);
\echo 'Lista administracyjna (20 pozycji)'
explain (analyze,buffers,timing off) select public.commerce_admin('orders','{"page":1}',null);
\echo 'Pulpit z danymi z ostatnich dni'
explain (analyze,buffers,timing off) select public.commerce_admin('report',jsonb_build_object('from',current_date-7),null);
rollback;
