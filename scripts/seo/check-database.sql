\set ON_ERROR_STOP on
begin;

do $$
begin
  if (select count(*) from app_private.website_editions
      where kind='blog' and edition=1 and effective_at is null and content->>'updated'='2026-12-06') <> 20 then
    raise exception 'Oczekiwano 20 prywatnych szkiców';
  end if;
  if public.website_public('blog','excel-start') <> '[]'::jsonb then
    raise exception 'Szkic jest widoczny w publicznej projekcji';
  end if;
  if has_table_privilege('anon','app_private.analytics_local_events','select')
      or has_table_privilege('authenticated','app_private.analytics_test_conversions','select') then
    raise exception 'Przyznano bezpośredni dostęp do danych analitycznych';
  end if;
  if app_private.commerce_enabled() then
    raise exception 'Uruchom kontrolę na bazie z domyślnie wyłączonym handlem';
  end if;
end
$$;

insert into app_private.website_redirects(old_path,new_path) values('/proba-etap-11-a','/proba-etap-11-b');
do $$
begin
  begin
    insert into app_private.website_redirects(old_path,new_path) values('/proba-etap-11-b','/proba-etap-11-a');
    raise exception 'Zaakceptowano pętlę';
  exception when raise_exception then
    if sqlerrm<>'admin_redirect_chain' then raise; end if;
  end;
end
$$;

insert into app_private.website_entries(kind,slug,revision,current_edition)
values ('seo','etap11-proba',1,1);
insert into app_private.website_editions(kind,slug,edition,content)
values ('seo','etap11-proba',1,'{"path":"/blog","title":"Tytuł testowy","description":"Opis strony testowej","index":false}');
do $$
begin
  if public.website_sitemap_flags(array['/blog']) ? '/blog' then
    raise exception 'Szkic SEO zmienił mapę witryny';
  end if;
end
$$;
update app_private.website_editions set effective_at=now() where kind='seo' and slug='etap11-proba';
do $$
begin
  if public.website_sitemap_flags(array['/blog']) #>> '{/blog,index}' is distinct from 'false' then
    raise exception 'Opublikowane noindex nie dotarło do mapy';
  end if;
end
$$;

set local role authenticated;
do $$
begin
  begin
    perform public.analytics_local_report(7);
    raise exception 'Zaakceptowano odczyt bez uprawnień';
  exception when insufficient_privilege then
    null;
  end;
end
$$;
reset role;

insert into app_private.orders(number,idempotency_key,request_hash,quote_hash,environment,subtotal_grosze,discount_grosze,status,paid_at)
values ('ETAP11-TEST-PENDING',gen_random_uuid(),repeat('0',64),repeat('1',64),'test',4900,500,'pending',null),
       ('ETAP11-TEST-PAID',gen_random_uuid(),repeat('0',64),repeat('1',64),'test',4900,500,'paid',now());
do $$
begin
  if (select count(*) from app_private.analytics_test_conversions
      where transaction_id like 'ETAP11-TEST-%' and event='purchase' and amount_grosze=4400) <> 1
     or exists (select 1 from app_private.analytics_test_conversions where transaction_id='ETAP11-TEST-PENDING') then
    raise exception 'Nieprawidłowa projekcja zakupu i rabatu';
  end if;
end
$$;

with paid as (
  select id from app_private.orders where number='ETAP11-TEST-PAID'
), attempt as (
  insert into app_private.payment_attempts(order_id,request_key,provider,provider_session,method,amount_grosze,currency,status,paid_at)
  select id,gen_random_uuid(),'simulator',gen_random_uuid(),'blik',4400,'PLN','paid',now() from paid
  returning id,order_id
), receipt as (
  insert into app_private.payment_events(provider,event_id,order_id,attempt_id,event_type,amount_grosze,currency,environment,payload_hash,outcome)
  select 'simulator',gen_random_uuid(),order_id,id,'paid',4400,'PLN','test',repeat('2',64),'applied' from attempt
  returning provider,event_id,order_id
)
insert into app_private.payment_refunds(order_id,provider,payment_event_id,external_payment,amount_grosze,reason,status,request_key,request_hash,requested_by,finalized_at)
select order_id,provider,event_id,'synthetic',900,'Zwrot testowy Etapu 11','completed',gen_random_uuid(),repeat('3',64),gen_random_uuid(),now()
from receipt;
do $$
begin
  if (select count(distinct event_id) from app_private.analytics_test_conversions where transaction_id='ETAP11-TEST-PAID') <> 2
     or not exists(select 1 from app_private.analytics_test_conversions where transaction_id='ETAP11-TEST-PAID'
       and event='refund' and amount_grosze=900 and currency='PLN') then
    raise exception 'Nieprawidłowa projekcja częściowego zwrotu';
  end if;
end
$$;

rollback;
