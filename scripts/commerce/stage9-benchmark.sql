-- Rollback-only load probe for an isolated simulator database.
begin;
do $$ begin
  if not app_private.commerce_enabled() or not exists(select 1 from public.courses where id='SN-89002' and slug='test-sprzedazy-wykres')
    then raise exception 'Odmowa użycia innej bazy'; end if;
end $$;
create temporary table benchmark_account as
select r.user_id from public.user_roles r join auth.users u on u.id=r.user_id
where r.role in ('admin','superadmin') and u.email_confirmed_at is not null and split_part(u.email,'@',2)='example.test'
and not exists(select 1 from app_private.account_suspensions s where s.user_id=r.user_id)
order by r.user_id limit 1;
select set_config('request.jwt.claims',jsonb_build_object('role','authenticated','aal','aal2','sub',user_id)::text,true) is not null
from benchmark_account;
insert into public.courses(id,slug,category_id,subject,status,access,current_version,position)
select 'SN-'||(89501+n),'test-sprzedazy-pomiar-'||n,'excel','Arkusze i formuły','draft','paid','1.0.0',95000+n
from generate_series(1,1000) n;
insert into public.course_versions(course_id,version,title,level,catalog_fields,lms_enabled)
select c.id,'1.0.0','Pomiar kursu '||c.position,'podstawowy',v.catalog_fields,true from public.courses c
cross join public.course_versions v where c.slug like 'test-sprzedazy-pomiar-%' and (v.course_id,v.version)=('SN-89002','1.0.0');
insert into public.offers(kind,slug,title,category_id,art,hours,level,skills,position,visible)
select (case when n%2=0 then 'sciezki' else 'pakiety' end)::public.offer_kind,'test-sprzedazy-pomiar-'||n,
  'Pakiet pomiarowy '||n,'excel',1,12,'Podstawowy',array['Analiza danych'],98000+n,false from generate_series(1,100) n;
insert into public.products(id,offer_kind,offer_slug)
select 'test-commerce-pomiar-'||slug,kind,slug from public.offers where slug like 'test-sprzedazy-pomiar-%';
insert into app_private.offer_versions(product_id,edition,title,description,audience,goals,requirements,access_terms,completion_terms,note)
select id,1,'Oferta syntetyczna','Dane do lokalnych pomiarów','Zespół testowy',array['Pomiary'],
  'Środowisko testowe','Wyłącznie pomiary','Kurs pomiarowy','Pomiar w transakcji' from public.products where id like 'test-commerce-pomiar-%';
insert into app_private.offer_version_courses(edition_id,course_id,position)
select v.id,'SN-'||(89501+((split_part(v.product_id,'-',7)::integer-1)*10+n)),n
from app_private.offer_versions v cross join generate_series(1,10)n where v.product_id like 'test-commerce-pomiar-%';
insert into app_private.orders(number,buyer_id,idempotency_key,request_hash,quote_hash,environment,subtotal_grosze,status,fulfillment,paid_at,fulfilled_at)
select 'BENCH-9-'||n,user_id,gen_random_uuid(),repeat('0',64),repeat('1',64),'test',3999,'paid','fulfilled',now(),now()
from generate_series(1,1001)n cross join benchmark_account;
insert into app_private.order_items(order_id,product_id,price_id,title,category,amount_grosze,access_days,update_policy,product_kind)
select o.id,x.product_id,x.id,'Syntetyczny pomiar Premium','Excel',3999,30,'current_release','premium30'
from app_private.orders o cross join lateral (
  select * from public.prices p where p.product_id='test-commerce-premium-30' and ends_at is null limit 1
)x where o.number like 'BENCH-9-%';
insert into app_private.premium_periods(item_id,order_id,user_id,days,starts_at,ends_at,renewed)
select i.id,o.id,o.buyer_id,30,now()-make_interval(hours=>n*720),now()-make_interval(hours=>(n-1)*720),n<1000
from app_private.orders o join app_private.order_items i on i.order_id=o.id
cross join lateral (select split_part(o.number,'-',3)::integer n) a
where o.number like 'BENCH-9-%' and o.number<>'BENCH-9-1001';
insert into public.course_entitlements(user_id,course_id,source,source_reference,granted_at,starts_at,expires_at)
select p.user_id,'SN-89002','subscription','commerce:premium:'||p.item_id,p.starts_at,p.starts_at,p.ends_at
from app_private.premium_periods p join app_private.orders o on o.id=p.order_id where o.number like 'BENCH-9-%';
insert into app_private.order_item_courses(order_id,item_id,course_id,course_version,slug,title,materials,position)
select o.id,i.id,c.id,c.current_version,c.slug,v.title,'[]',row_number() over(order by c.id)
from app_private.orders o join app_private.order_items i on i.order_id=o.id
cross join public.courses c join public.course_versions v on (v.course_id,v.version)=(c.id,c.current_version)
where o.number='BENCH-9-1001' and c.slug like 'test-sprzedazy-pomiar-%' order by c.id limit 100;
\echo 'Biblioteka produktu'
explain (analyze,buffers,timing off) select public.commerce_catalog('[]','premium-30');
\echo 'Kontrola dostępu przy 1000 źródeł'
explain (analyze,buffers,timing off) select app_private.lms_can_open('SN-89002');
\echo 'Panel uczestnika'
explain (analyze,buffers,timing off) select public.learning_offers('premium',null,1);
\echo 'Paginacja wyszukiwania kursów'
explain (analyze,buffers,timing off) select public.offer_admin_list('courses','pomiar',81,'');
\echo 'Paginacja ofert'
explain (analyze,buffers,timing off) select public.offer_admin_list('pakiety','pomiar',4,'');
\echo 'Pięć kategorii raportu'
explain (analyze,buffers,timing off) select public.offer_sales_report();
\echo 'Koszt zapisu jednego okresu i 100 źródeł po kwalifikacji oferty'
explain (analyze,buffers,timing off)
select app_private.premium_activate(o,i) from app_private.orders o join app_private.order_items i on i.order_id=o.id
where o.number='BENCH-9-1001';
rollback;
