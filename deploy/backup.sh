#!/usr/bin/env bash
set -euo pipefail
umask 077
source "$(dirname -- "$0")/common.sh"
: "${KURSAVIO_BACKUP_DIR:?}" "${KURSAVIO_BACKUP_RECIPIENT_CERT:?}" "${KURSAVIO_BACKUP_SFTP:?}" "${KURSAVIO_BACKUP_REMOTE_DIR:?}"
retention=${KURSAVIO_BACKUP_LOCAL_DAYS:-14}
[[ "$retention" =~ ^[0-9]{1,3}$ && "$KURSAVIO_BACKUP_SFTP" =~ ^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$ &&
   "$KURSAVIO_BACKUP_REMOTE_DIR" =~ ^/[a-zA-Z0-9._/-]+$ && "$KURSAVIO_BACKUP_REMOTE_DIR" != *..* ]]
destination=$(realpath -e "$KURSAVIO_BACKUP_DIR")
[[ "$(stat -c '%a' "$destination")" == 700 && "$destination/" != "$root/"* ]]
exec 9>"$destination/.backup.lock"
flock -n 9
scratch=$(mktemp -d "$destination/.working.XXXXXX")
paused=false
success=false
services=$(compose ps --services --status running)

running() { printf '%s\n' "$services" | grep -Fxq "$1"; }
resume() {
  local name
  for name in db storage auth rest app edge studio-worker; do
    if running "$name"; then compose start "$name" || return 1; fi
  done
  paused=false
}
cleanup() {
  local status=$?
  trap - EXIT
  if "$paused"; then resume || status=1; fi
  if "$success" && [[ "$status" == 0 ]]; then
    rm -rf -- "$scratch"
  else
    printf '%s\n' 'Kopia nieukończona. Dane robocze pozostają w prywatnym katalogu do sprawdzenia.' >&2
    logger -t kursavio-backup 'Błąd kopii stagingu'
    status=1
  fi
  exit "$status"
}
trap cleanup EXIT
paused=true
for name in edge app studio-worker; do
  if running "$name"; then compose stop "$name"; fi
done
if [[ "$KURSAVIO_VARIANT" == self-hosted ]]; then
  running db && running storage
  db=$(compose ps -q db)
  storage=$(compose ps -q storage)
  for name in auth rest storage db; do
    if running "$name"; then compose stop "$name"; fi
  done
  docker --host=unix:///var/run/docker.sock image inspect ghcr.io/supabase/mailpit:v1.31.3 >/dev/null
  bash scripts/lab/course-backup.sh backup "$db" "$storage" "$scratch/plain"
else
  bash deploy/snapshot-external.sh "$scratch/plain"
fi
resume
name="kursavio-stage-$(date -u +%Y%m%dT%H%M%SZ).cms"
digest=$(python3 scripts/ops/sealed-bundle.py seal "$scratch/plain" "$destination/$name" "$KURSAVIO_BACKUP_RECIPIENT_CERT")
printf '%s  %s\n' "$digest" "$name" > "$destination/$name.sha256"
sftp -q -b - -oBatchMode=yes -oStrictHostKeyChecking=yes "$KURSAVIO_BACKUP_SFTP" <<SFTP
cd "$KURSAVIO_BACKUP_REMOTE_DIR"
put "$destination/$name" "$name.part"
get "$name.part" "$scratch/remote.cms"
SFTP
[[ $(sha256sum < "$scratch/remote.cms" | cut -d' ' -f1) == "$digest" ]]
sftp -q -b - -oBatchMode=yes -oStrictHostKeyChecking=yes "$KURSAVIO_BACKUP_SFTP" <<SFTP
cd "$KURSAVIO_BACKUP_REMOTE_DIR"
put "$destination/$name.sha256" "$name.sha256.part"
rename "$name.part" "$name"
rename "$name.sha256.part" "$name.sha256"
SFTP
if (( 10#$retention > 0 )); then
  find "$destination" -maxdepth 1 -type f -mtime "+$retention" \
    -regextype posix-extended -regex '.*/kursavio-stage-[0-9]{8}T[0-9]{6}Z\.cms(\.sha256)?' -delete
fi
success=true
logger -t kursavio-backup 'Zapisano kopię stagingu i sprawdzono kopię z SFTP'
printf '%s\n' "$name"
