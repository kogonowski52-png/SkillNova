#!/usr/bin/env bash
set -euo pipefail

case "${KURSAVIO_TEST_LMS_DATABASE_CONTAINER:-}" in
  kursavio-e2e-db|supabase_db_kursavio-local) ;;
  *) printf '%s\n' 'Ustaw nazwę wydzielonego lokalnego kontenera PostgreSQL.' >&2; exit 2 ;;
esac
cd "$(dirname "$0")/../.."
container=$KURSAVIO_TEST_LMS_DATABASE_CONTAINER
work=$(mktemp -d /tmp/kursavio-stage11-upgrade.XXXXXX)
database=kursavio_stage11_upgrade_$(date +%s)_$$
run() { docker exec -i "$container" psql -X -U postgres -d "$database" -v ON_ERROR_STOP=1 "$@"; }

docker exec "$container" createdb -U postgres "$database"
trap 'docker exec "$container" dropdb -U postgres "$database"; rm -f "$work/infrastructure.sql" "$work/before" "$work/after"; rmdir "$work"' EXIT
docker exec "$container" pg_dump -U postgres --schema-only --no-owner --no-privileges -n auth -n storage -n extensions postgres > "$work/infrastructure.sql"
sed -E '/^CREATE POLICY (entitled_material|certificate_owner_pdf|certificate_operator_pdf|admin_material_select|admin_material_insert|admin_material_delete|studio_[A-Za-z_]+|project_packages_(read|insert)) /d; /^CREATE TRIGGER (kursavio_|marketing_account_).+ ON auth.users /d' "$work/infrastructure.sql" | run -q
run -qc 'create extension if not exists pgcrypto with schema extensions'
if [[ "${1:-}" == "--fresh" ]]; then
  for file in supabase/migrations/*.sql; do
    run -q -1 < "$file"
  done
  run -q < scripts/seo/check-database.sql
  printf '%s\n' 'Komplet migracji na pustej bazie z infrastrukturą Auth i Storage zaliczony.'
  exit
fi
for file in supabase/migrations/2026120{3,4}*.sql; do
  run -q -1 < "$file"
done
npm run --silent catalog:seed | run -q
run -q <<'SQL'
begin;
insert into app_private.orders(number,idempotency_key,request_hash,quote_hash,environment,subtotal_grosze,status,paid_at)
values('TEST-UPGRADE-ETAP11',gen_random_uuid(),repeat('0',64),repeat('1',64),'test',2999,'paid',now());
insert into app_private.website_entries(kind,slug,revision,current_edition)
values ('blog','test-upgrade-etap11',1,1);
insert into app_private.website_editions(kind,slug,edition,content,effective_at)
values ('blog','test-upgrade-etap11',1,'{"title":"Artykuł syntetyczny"}',now());
commit;
SQL

snapshot() {
  run -At <<'SQL'
select count(*),md5(jsonb_agg(to_jsonb(c) order by id)::text) from public.courses c;
select count(*),md5(jsonb_agg(to_jsonb(v) order by course_id,version)::text) from public.course_versions v;
select count(*),md5(jsonb_agg(to_jsonb(p) order by id)::text) from public.prices p;
select count(*),md5(jsonb_agg(to_jsonb(o) order by id)::text) from app_private.orders o;
select count(*),md5(jsonb_agg(to_jsonb(r) order by id)::text) from app_private.payment_refunds r;
select count(*),md5(jsonb_agg(to_jsonb(c) order by id)::text) from app_private.marketing_consents c;
select count(*),md5(jsonb_agg(to_jsonb(w) order by slug,edition)::text)
  from app_private.website_editions w where slug='test-upgrade-etap11';
SQL
}
snapshot > "$work/before"
for file in supabase/migrations/20261206*.sql; do
  run -q -1 < "$file"
done
snapshot > "$work/after"
cmp "$work/before" "$work/after"
run -q < scripts/seo/check-database.sql
printf '%s\n' 'Aktualizacja od Etapu 10 oraz zachowanie danych syntetycznych zaliczone.'
