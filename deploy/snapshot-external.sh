#!/usr/bin/env bash
set -euo pipefail
umask 077
source "$(dirname -- "$0")/assert-external-staging.sh"
: "${KURSAVIO_S3_ENDPOINT:?}" "${KURSAVIO_S3_PROFILE:?}"
[[ "$KURSAVIO_S3_ENDPOINT" == https://* ]]
target=${1:?}
[[ "$(realpath -m "$target")/" != "$(git rev-parse --show-toplevel)/"* ]]
mkdir -m 700 -- "$target" "$target/objects"
pg_dump --dbname='service=kursavio-staging' --format=custom --file="$target/database.dump"
pg_restore --list "$target/database.dump" > "$target/database-toc.txt"
query() { psql -XAt -F $'\t' 'service=kursavio-staging' -v ON_ERROR_STOP=1 -c "$1"; }
query 'select id from storage.buckets order by 1' > "$target/buckets.txt"
query "select bucket_id,count(*),sum((metadata->>'size')::bigint) from storage.objects group by 1 order by 1" > "$target/objects-summary.txt"
while IFS= read -r bucket; do
  [[ "$bucket" =~ ^[a-zA-Z0-9][a-zA-Z0-9._-]{0,62}$ ]]
  mkdir -m 700 -- "$target/objects/$bucket"
  aws --no-cli-pager --endpoint-url "$KURSAVIO_S3_ENDPOINT" --profile "$KURSAVIO_S3_PROFILE" \
    s3api list-objects-v2 --bucket "$bucket" --output json |
    python3 -c 'import json, sys
from pathlib import PurePosixPath
for item in json.load(sys.stdin).get("Contents", []):
    key = item["Key"]
    path = PurePosixPath(key)
    if path.is_absolute() or path.as_posix() != key or ".." in path.parts or any(ord(c)<32 or ord(c)==127 for c in key):
        sys.exit("Klucz Storage nie może zostać bezpiecznie odwzorowany w systemie plików.")'
  aws --no-cli-pager --endpoint-url "$KURSAVIO_S3_ENDPOINT" --profile "$KURSAVIO_S3_PROFILE" \
    s3 sync "s3://$bucket/" "$target/objects/$bucket/" --only-show-errors
  read -r expected bytes <<< "$(awk -F '\t' -v name="$bucket" '$1==name {print $2, $3}' "$target/objects-summary.txt")"
  count=$(find "$target/objects/$bucket" -type f -printf 1 | wc -c)
  [[ "$count" == "${expected:-0}" ]]
  if [[ -n "$bytes" ]]; then
    actual=$(find "$target/objects/$bucket" -type f -printf '%s\n' | awk '{sum += $1} END {printf "%.0f", sum}')
    [[ "$actual" == "$bytes" ]]
  fi
done < "$target/buckets.txt"
