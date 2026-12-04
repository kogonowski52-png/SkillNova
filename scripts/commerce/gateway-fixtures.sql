-- Run via psql on a dedicated local test database after loading fixtures.sql.
-- Supply isolated_database, account_id and gateway_machine_key through private input.
\if :{?isolated_database}
\else
\echo 'Wskaż po nazwie dedykowaną bazę laboratoryjną.'
\quit 3
\endif
begin;
select set_config('kursavio.fixture.gateway_database', :'isolated_database',true) as checked_database \gset
select set_config('kursavio.fixture.gateway_account', :'account_id',true) as checked_account \gset
select set_config('kursavio.fixture.gateway_key', :'gateway_machine_key',true) as checked_key \gset

do $$
declare account_id uuid:=current_setting('kursavio.fixture.gateway_account')::uuid;
  secret text:=current_setting('kursavio.fixture.gateway_key');
begin
  if current_database()<>current_setting('kursavio.fixture.gateway_database') or not app_private.commerce_enabled()
    or secret !~ '^[a-f0-9]{64}$' or exists(select 1 from app_private.commerce_test_config where machine_key=secret)
    or exists(select 1 from app_private.orders where environment='production')
    or exists(select 1 from app_private.payment_attempts where provider<>'local_gateway')
    or exists(select 1 from app_private.commerce_gateway_accounts a where (a.id,a.gateway_key) is distinct from (account_id,secret)) then
    raise exception 'Odmowa instalacji konfiguracji laboratoryjnej';
  end if;
  insert into app_private.commerce_gateway_accounts(id,gateway_key) values(account_id,secret) on conflict(id) do nothing;
end
$$;
commit;
