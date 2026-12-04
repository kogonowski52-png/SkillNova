#!/usr/bin/env bash
set -euo pipefail

case "${KURSAVIO_TEST_LMS_DATABASE_CONTAINER:-}" in
  kursavio-e2e-db|supabase_db_kursavio-local) ;;
  *) printf '%s\n' 'Ustaw nazwę wydzielonego lokalnego kontenera PostgreSQL.' >&2; exit 2 ;;
esac
cd "$(dirname "$0")/../.."
work=$(mktemp -d /tmp/kursavio-migration-8a.XXXXXX)
container=$KURSAVIO_TEST_LMS_DATABASE_CONTAINER
stamp=$(date +%s)_$$
clean=kursavio_8a_clean_$stamp
upgrade=kursavio_8a_upgrade_$stamp

run() { docker exec -i "$container" psql -X -U postgres -d "$1" -v ON_ERROR_STOP=1 "${@:2}"; }
new_database() {
  docker exec "$container" createdb -U postgres "$1"
  sed -E '/^CREATE POLICY (entitled_material|certificate_owner_pdf|certificate_operator_pdf|admin_material_select|admin_material_insert|admin_material_delete|studio_[A-Za-z_]+|project_packages_(read|insert)) /d; /^CREATE TRIGGER kursavio_.+ ON auth.users /d' "$work/infrastructure.sql" | run "$1" -q
  run "$1" -qc 'create extension if not exists pgcrypto with schema extensions'
}
migrate() {
  local target=$1
  shift
  for file in "$@"; do run "$target" -q -1 < "$file"; printf '%s %s\n' "$target" "$(basename "$file")"; done
}
snapshot() {
  run "$1" -At <<'SQL'
select count(*),md5(jsonb_agg(to_jsonb(c) order by id)::text) from public.courses c;
select count(*),md5(jsonb_agg(to_jsonb(v) order by course_id,version)::text) from public.course_versions v;
select count(*),md5(jsonb_agg(to_jsonb(p) order by id)::text) from public.prices p;
select count(*),md5(jsonb_agg(to_jsonb(b) order by course_id,version,module_position,position)::text) from public.lesson_bodies b;
select count(*),md5(jsonb_agg(to_jsonb(m) order by id)::text) from public.materials m;
SQL
}

docker exec "$container" pg_dump -U postgres --schema-only -n auth -n storage -n extensions postgres > "$work/infrastructure.sql"
new_database "$clean"
migrate "$clean" supabase/migrations/*.sql
new_database "$upgrade"
migrate "$upgrade" supabase/migrations/20261203*.sql supabase/migrations/202612040001*.sql
npm run --silent catalog:seed | run "$upgrade" -q
snapshot "$upgrade" > "$work/upgrade-before"
migrate "$upgrade" supabase/migrations/20261204000{2,3,4,5}*.sql
snapshot "$upgrade" > "$work/upgrade-after"
cmp "$work/upgrade-before" "$work/upgrade-after"
# An order already present on 8A must keep its exact amount, attempt and callback.
run "$upgrade" -q <<'SQL'
insert into app_private.orders(id,number,idempotency_key,request_hash,quote_hash,environment,subtotal_grosze,status,paid_at)
values('a4bf2157-fc98-49f4-8aad-c1a430e0e9ad','TEST-UPGRADE-8A',gen_random_uuid(),repeat('0',64),repeat('1',64),'test',2999,'paid',now());
insert into app_private.payment_attempts(id,order_id,request_key,provider,provider_session,method,status,amount_grosze,currency,paid_at)
values('88f9bdfe-ad44-49e1-ab16-b37adb863e35','a4bf2157-fc98-49f4-8aad-c1a430e0e9ad',gen_random_uuid(),'simulator',
'88f9bdfe-ad44-49e1-ab16-b37adb863e35','blik','paid',2999,'PLN',now());
insert into app_private.payment_events(provider,event_id,order_id,attempt_id,event_type,amount_grosze,currency,environment,payload_hash,outcome)
values('simulator','db88effc-378c-44a7-93b0-fcece4b4851f','a4bf2157-fc98-49f4-8aad-c1a430e0e9ad','88f9bdfe-ad44-49e1-ab16-b37adb863e35',
'paid',2999,'PLN','test',repeat('2',64),'applied');
SQL
order_snapshot() {
  run "$1" -At <<'SQL'
select o.number,o.status,o.total_grosze,a.status,a.provider_session,e.event_id,e.payload_hash,e.outcome
from app_private.orders o join app_private.payment_attempts a on a.order_id=o.id join app_private.payment_events e on e.attempt_id=a.id
where o.number='TEST-UPGRADE-8A';
SQL
}
order_snapshot "$upgrade" > "$work/order-before"
migrate "$upgrade" supabase/migrations/20261204000{6,7,8}*.sql
order_snapshot "$upgrade" > "$work/order-after"
cmp "$work/order-before" "$work/order-after"
snapshot "$upgrade" > "$work/catalog-after-8b"
cmp "$work/upgrade-before" "$work/catalog-after-8b"
run "$upgrade" -q <<'SQL'
insert into app_private.commerce_gateway_accounts(id,gateway_key)
values('7e018032-38f2-4c8d-b8c0-01aef251f08c',encode(extensions.gen_random_bytes(32),'hex'));
insert into app_private.orders(id,number,idempotency_key,request_hash,quote_hash,environment,subtotal_grosze,status)
values('b4bf2157-fc98-49f4-8aad-c1a430e0e9ad','TEST-UPGRADE-8B',gen_random_uuid(),repeat('0',64),repeat('1',64),'test',2999,'pending');
insert into app_private.payment_attempts(id,order_id,request_key,provider,provider_session,method,amount_grosze,currency,gateway_account,provider_reference,provider_payment,initiation)
values('98f9bdfe-ad44-49e1-ab16-b37adb863e35','b4bf2157-fc98-49f4-8aad-c1a430e0e9ad',gen_random_uuid(),'local_gateway',
'98f9bdfe-ad44-49e1-ab16-b37adb863e35','blik',2999,'PLN','7e018032-38f2-4c8d-b8c0-01aef251f08c',gen_random_uuid(),'236f1875-94e3-48ca-bad6-c403aa378118','ready');
insert into app_private.payment_events(provider,event_id,order_id,attempt_id,event_type,amount_grosze,currency,environment,payload_hash,outcome,gateway_account,provider_payment)
values('local_gateway',gen_random_uuid(),'b4bf2157-fc98-49f4-8aad-c1a430e0e9ad','98f9bdfe-ad44-49e1-ab16-b37adb863e35',
'pending',2999,'PLN','test',repeat('2',64),'applied','7e018032-38f2-4c8d-b8c0-01aef251f08c','236f1875-94e3-48ca-bad6-c403aa378118');
SQL
gateway_snapshot() {
  run "$1" -At <<'SQL'
select a.id,a.provider_session,a.provider_reference,a.provider_payment,e.event_id,e.provider_payment,e.outcome
from app_private.payment_attempts a join app_private.payment_events e on e.attempt_id=a.id where a.provider='local_gateway';
SQL
}
gateway_snapshot "$upgrade" > "$work/gateway-before"
migrate "$upgrade" supabase/migrations/202612040009*.sql
gateway_snapshot "$upgrade" > "$work/gateway-after"
cmp "$work/gateway-before" "$work/gateway-after"
order_snapshot "$upgrade" > "$work/order-after-hotpay"
cmp "$work/order-before" "$work/order-after-hotpay"
snapshot "$upgrade" > "$work/catalog-after-hotpay"
cmp "$work/upgrade-before" "$work/catalog-after-hotpay"
migrate "$upgrade" supabase/migrations/20261204001{0,1,2,3,4}_*.sql
order_snapshot "$upgrade" > "$work/order-after-finance"
cmp "$work/order-before" "$work/order-after-finance"
gateway_snapshot "$upgrade" > "$work/gateway-after-finance"
cmp "$work/gateway-before" "$work/gateway-after-finance"
snapshot "$upgrade" > "$work/catalog-after-finance"
cmp "$work/upgrade-before" "$work/catalog-after-finance"
for target in "$clean" "$upgrade"; do
  result=$(run "$target" -Atc "select app_private.commerce_enabled(),public.commerce_catalog() is null,not exists(select 1 from app_private.commerce_gateway_accounts where provider='hotpay')")
  test "$result" = 'f|t|t'
done
printf '%s\n' 'Migracje na pustej bazie, aktualizacja, zachowanie danych i domyślna blokada są zgodne.'
