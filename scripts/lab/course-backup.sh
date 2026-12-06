#!/usr/bin/env bash
set -euo pipefail
umask 077

# The helper uses only a local volume. It never mounts the Docker socket.
helper=ghcr.io/supabase/mailpit:v1.31.3
docker_local() { docker --host=unix:///var/run/docker.sock "$@"; }
require_path() {
  local candidate checkout
  candidate=$(realpath -m "$1")
  checkout=$(git rev-parse --show-toplevel)
  case "$candidate/" in "$checkout/"*) return 1 ;; esac
  printf '%s\n' "$candidate"
}
mount_volume() {
  local info
  info=$(docker_local inspect --format '{{range .Mounts}}{{println .Type .Name .Destination}}{{end}}' "$1")
  printf '%s\n' "$info" | awk -v path="$2" '$1=="volume" && $3==path {print $2}'
}
capture() {
  local folder db storage db_volume storage_volume
  db=$1
  storage=$2
  folder=$(require_path "$3")
  if [[ $(docker_local inspect --format '{{.State.Status}}' "$db") != exited ||
        $(docker_local inspect --format '{{.State.Status}}' "$storage") != exited ||
        $(docker_local inspect --format '{{.HostConfig.NetworkMode}}' "$db") != "$(docker_local inspect --format '{{.HostConfig.NetworkMode}}' "$storage")" ]]; then
    printf '%s\n' 'Zatrzymaj zapis i użyj pary zatrzymanych kontenerów tej samej instalacji.' >&2
    exit 1
  fi
  db_volume=$(mount_volume "$db" /var/lib/postgresql/data)
  storage_volume=$(mount_volume "$storage" /mnt)
  [[ -n "$db_volume" && -n "$storage_volume" && "$db_volume" != "$storage_volume" ]]
  mkdir -m 700 -- "$folder"
  docker_local inspect --format 'PostgreSQL {{.Image}} {{.Config.Image}}' "$db" > "$folder/images.txt"
  docker_local inspect --format 'Storage {{.Image}} {{.Config.Image}}' "$storage" >> "$folder/images.txt"
  git rev-parse HEAD > "$folder/revision.txt"
  docker_local cp "$db:/etc/postgresql" - | gzip -1 > "$folder/postgres-config.tgz"
  for pair in "postgres:$db_volume" "storage:$storage_volume"; do
    local entry=${pair#*:}
    docker_local run --rm --pull=never --network none --read-only --entrypoint tar \
      --mount "type=volume,source=$entry,target=/snapshot,readonly" \
      "$helper" -C /snapshot -cf - . | gzip -1 > "$folder/${pair%%:*}.tgz"
  done
  (
    cd "$folder"
    sha256sum -- postgres.tgz storage.tgz postgres-config.tgz images.txt revision.txt > SHA256SUMS
  )
}
validate() {
  local folder=$1
  python3 - "$folder" <<'PY'
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys
import tarfile

root = Path(sys.argv[1])
files = {"postgres.tgz", "storage.tgz", "postgres-config.tgz", "images.txt", "revision.txt"}
if any((root / name).is_symlink() or not (root / name).is_file()
       for name in files | {"SHA256SUMS"}):
    raise SystemExit("Oczekiwano zwykłych plików kopii bez dowiązań.")
lines = (root / "SHA256SUMS").read_text().splitlines()
if len(lines) != len(files) or {
    line.split("  ", 1)[1] for line in lines
    if re.fullmatch(r"[a-f0-9]{64}  [a-z.-]+", line)
} != files:
    raise SystemExit("Niepoprawny manifest kopii.")
subprocess.run(["sha256sum", "-c", "SHA256SUMS", "--status"], cwd=root, check=True)
for name in ("postgres.tgz", "storage.tgz", "postgres-config.tgz"):
    with tarfile.open(root / name, "r|gz") as archive:
        seen = set()
        for item in archive:
            path = PurePosixPath(item.name)
            if path.is_absolute() or ".." in path.parts or path in seen:
                raise SystemExit(f"Nieprawidłowa ścieżka w {name}")
            if not (item.isfile() or item.isdir()):
                raise SystemExit(f"Niedozwolony typ wpisu w {name}")
            seen.add(path)
        if name == "postgres.tgz" and not {PurePosixPath("PG_VERSION"), PurePosixPath("global/pg_control")} <= seen:
            raise SystemExit("Archiwum nie zawiera kompletnego katalogu PostgreSQL.")
PY
}
populate() {
  local folder suffix image_name volume
  folder=$(require_path "$1")
  validate "$folder"
  suffix=$(python3 -c 'import secrets; print(secrets.token_hex(8))')
  for image_name in postgres storage; do
    volume="kursavio-restore-$suffix-$image_name"
    if docker_local volume inspect "$volume" >/dev/null 2>&1; then
      printf '%s\n' 'Docelowy wolumen już istnieje.' >&2
      exit 1
    fi
    docker_local volume create --label kursavio.restore=candidate "$volume"
    gzip -dc "$folder/$image_name.tgz" | docker_local run --rm -i --pull=never \
      --network none --read-only --entrypoint tar \
      --mount "type=volume,source=$volume,target=/snapshot" "$helper" -C /snapshot -xpf -
    # Repack the isolated candidate and compare every regular file with the snapshot.
    docker_local run --rm --pull=never --network none --read-only --entrypoint tar \
      --mount "type=volume,source=$volume,target=/snapshot,readonly" \
      "$helper" -C /snapshot -cf - . | python3 -c '
import hashlib, sys, tarfile
def inventory(src):
    with tarfile.open(fileobj=src, mode="r|*") as archive:
        return {member.name: (member.uid, member.gid, member.mode,
                hashlib.file_digest(archive.extractfile(member), "sha256").digest() if member.isfile() else None)
                for member in archive}
with open(sys.argv[1], "rb") as original:
    if inventory(original) != inventory(sys.stdin.buffer):
        raise SystemExit("Zawartość wolumenu różni się od kopii")
' "$folder/$image_name.tgz"
  done
}
case "${1:-}" in
  backup)
    [[ $# == 4 ]]
    capture "$2" "$3" "$4"
    validate "$(require_path "$4")"
    ;;
  verify)
    [[ $# == 2 ]]
    validate "$(require_path "$2")"
    ;;
  restore-volumes)
    [[ $# == 2 ]]
    populate "$2"
    ;;
  *)
    printf '%s\n' 'Użycie: bash scripts/lab/course-backup.sh backup KONTENER_DB KONTENER_STORAGE NOWY_KATALOG' \
      '       bash scripts/lab/course-backup.sh verify|restore-volumes KATALOG_KOPII' >&2
    exit 2
    ;;
esac
