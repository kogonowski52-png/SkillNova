#!/usr/bin/env bash
set -euo pipefail
source "$(dirname -- "$0")/common.sh"
[[ "${1:-}" == --staging-approved ]] || { printf '%s\n' 'Wymagane świadome zatwierdzenie migracji stagingu.' >&2; exit 2; }
if [[ "$KURSAVIO_VARIANT" == self-hosted ]]; then
  database=("${stack[@]}" exec -T db psql -X -U postgres -d postgres -v ON_ERROR_STOP=1)
else
  source deploy/assert-external-staging.sh
  database=(psql -X 'service=kursavio-staging' -v ON_ERROR_STOP=1)
fi

{
  cat <<'SQL'
select pg_advisory_lock(247108312);
create schema if not exists kursavio_migrations;
revoke all on schema kursavio_migrations from public, anon, authenticated;
do $guard$
begin
  if to_regclass('public.courses') is not null
     and to_regclass('kursavio_migrations.history') is null then
    raise exception 'Istniejąca baza bez zatwierdzonego rejestru migracji';
  end if;
end
$guard$;
create table if not exists kursavio_migrations.history (
  migration text primary key,
  sha256 text not null,
  applied_at timestamptz not null default now()
);
SQL
  for file in supabase/migrations/*.sql; do
    name=${file##*/}
    [[ "$name" =~ ^[0-9]{12,14}_[a-z0-9_]+\.sql$ ]] || exit 2
    digest=$(sha256sum < "$file")
    digest=${digest%% *}
    printf "select exists(select 1 from kursavio_migrations.history where migration='%s') as installed \\\\gset\n" "$name"
    printf '%s\n' '\if :installed'
    printf "do \$check\$ begin if exists(select 1 from kursavio_migrations.history where migration='%s' and sha256<>'%s') then raise exception 'Zmieniła się zastosowana migracja %s'; end if; end \$check\$;\n" "$name" "$digest" "$name"
    printf '%s\n' '\else' 'begin;'
    cat "$file"
    printf "\ninsert into kursavio_migrations.history(migration,sha256) values('%s','%s');\ncommit;\n" "$name" "$digest"
    printf '%s\n' '\endif'
  done
  printf "%s\n" "notify pgrst, 'reload schema';"
} | "${database[@]}"
