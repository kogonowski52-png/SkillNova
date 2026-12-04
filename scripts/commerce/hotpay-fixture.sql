-- Apply only to the dedicated offline HotPay database after fixtures.sql.
begin;
select set_config('kursavio.fixture.hotpay_account', :'account_id', true) as account \gset
select set_config('kursavio.fixture.hotpay_key', :'gateway_machine_key', true) as machine_key \gset

do $$
declare
  account uuid:=current_setting('kursavio.fixture.hotpay_account')::uuid;
  secret text:=current_setting('kursavio.fixture.hotpay_key');
begin
  if current_database()<>'kursavio_8b1_hotpay_offline' or not app_private.commerce_enabled()
    or secret !~ '^[a-f0-9]{64}$' or exists(select 1 from app_private.commerce_test_config where machine_key=secret)
    or exists(select 1 from app_private.orders where environment<>'test')
    or exists(select 1 from app_private.payment_attempts where provider<>'hotpay')
    or exists(select 1 from app_private.commerce_gateway_accounts a where (a.id,a.provider,a.gateway_key) is distinct from (account,'hotpay',secret))
  then raise exception 'Odmowa instalacji konfiguracji HotPay offline'; end if;
  insert into app_private.commerce_gateway_accounts(id,provider,gateway_key)
    values(account,'hotpay',secret) on conflict(id) do nothing;
end
$$;
commit;
