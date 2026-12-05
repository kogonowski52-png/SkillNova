-- Rollback-only benchmark. It creates no mail transport calls.
begin;
do $$ begin
  if not app_private.commerce_enabled() or not exists(select 1 from public.courses where id='SN-89001' and slug='test-sprzedazy-arkusz')
    then raise exception 'Odmowa użycia innej bazy'; end if;
end $$;
create temporary table marketing_benchmark_account as
select r.user_id from public.user_roles r join auth.users u on u.id=r.user_id
where r.role='superadmin' and u.email_confirmed_at is not null and split_part(u.email,'@',2)='example.test'
and not exists(select 1 from app_private.account_suspensions s where s.user_id=r.user_id)
order by r.user_id limit 1;
select set_config('request.jwt.claims',jsonb_build_object('role','authenticated','aal','aal2','sub',user_id)::text,true) is not null
from marketing_benchmark_account;
insert into app_private.marketing_contacts(email,status)
  select 'bench-stage10-'||n||'@example.test','active' from generate_series(1,10000)n;
insert into app_private.marketing_consents(contact_id,purpose,version,source,confirmed_at)
  select id,'newsletter','10-test-1','newsletter',now() from app_private.marketing_contacts where email like 'bench-stage10-%';
insert into app_private.marketing_campaigns(label,subject,preheader,purpose,segment,blocks,max_recipients,state,planned_at)
  select 'Syntetyczna kampania '||n,'Próba wydajności','Próba bez wysyłki','newsletter','all',
    '[{"type":"heading","text":"Pomiar Kursavio"}]',1000,case when n=1 then 'scheduled' else 'draft' end,now()
  from generate_series(1,100)n;
insert into app_private.discount_rules(code,revision,mode,value,starts_at,ends_at,capacity,customer_limit,visibility,state)
  select 'BENCH-TEN-'||n,1,'percent',10,now()-interval '1 day',now()+interval '1 day',500,1,'shared','active'
  from generate_series(1,1000)n;
insert into app_private.marketing_jobs(contact_id,consent_id,key,kind)
  select a.contact_id,a.id,'bench-ten:'||a.id,'welcome' from app_private.marketing_consents a
  join app_private.marketing_contacts c on c.id=a.contact_id where c.email like 'bench-stage10-%';
update app_private.marketing_settings set paused=false;

\echo 'Paginacja odbiorców (15 z 10 000)'
explain (analyze,buffers,timing off) select public.marketing_admin_read('audience',350,null);
\echo 'Segmentacja'
explain (analyze,buffers,timing off) select count(*) from app_private.marketing_campaigns c
  cross join lateral app_private.marketing_recipients(c) r where label='Syntetyczna kampania 1';
\echo 'Zaplanowanie kolejki'
explain (analyze,buffers,timing off) select app_private.marketing_tick();
\echo 'Kontrola warunków wysyłki'
explain (analyze,buffers,timing off) select app_private.marketing_allowed(j) from app_private.marketing_jobs j
  where j.key like 'bench-ten:%' limit 100;
\echo 'Anulowanie kampanii i kolejki'
explain (analyze,buffers,timing off) update app_private.marketing_jobs set cancelled_at=now()
  where campaign_id=(select id from app_private.marketing_campaigns where label='Syntetyczna kampania 1')
    and sent_at is null and cancelled_at is null;
\echo 'Raport'
explain (analyze,buffers,timing off) select app_private.marketing_report();
\echo 'Rozliczenie kodu w checkout'
explain (analyze,buffers,timing off) select app_private.marketing_discount(
  '{"subtotal":6998,"items":[{"id":"test-commerce-arkusz","amount":2999,"available":true,"owned":false,"kind":"course"},
  {"id":"test-commerce-wykres","amount":3999,"available":true,"owned":false,"kind":"course"}]}',
  auth.uid(),'BENCH-TEN-1000');
rollback;
