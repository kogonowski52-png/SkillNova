#!/usr/bin/env bash
# Require an identifier provisioned only in the independently verified staging project.
: "${PGSERVICEFILE:?Wskaż prywatną usługę libpq ze stagingowym endpointem verify-full}"
: "${KURSAVIO_STAGING_DATABASE_ID:?Ustaw identyfikator bazy stagingowej}"
if [[ ! "$KURSAVIO_STAGING_DATABASE_ID" =~ ^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$ ]]; then
  printf '%s\n' 'Niepoprawny identyfikator bazy stagingowej.' >&2
  return 1
fi
actual=$(psql -XAt 'service=kursavio-staging' -v ON_ERROR_STOP=1 \
  -c 'select id from kursavio_deployment.staging_target where singleton') || return 1
if [[ "$actual" != "$KURSAVIO_STAGING_DATABASE_ID" ]]; then
  printf '%s\n' 'Usługa nie wskazuje zatwierdzonej bazy stagingowej.' >&2
  return 1
fi
