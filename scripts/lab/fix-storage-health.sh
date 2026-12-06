#!/usr/bin/env bash
set -euo pipefail

# The Supabase CLI container's immutable probe resolves wget through PATH.
# A container-local shim corrects only that probe and leaves the volume intact.
docker_local() {
  docker --host=unix:///var/run/docker.sock "$@"
}
name=supabase_storage_kursavio-local
project=$(docker_local inspect --format '{{index .Config.Labels "com.supabase.cli.project"}}' "$name")
workdir=$(docker_local inspect --format '{{index .Config.Labels "com.supabase.cli.workdir"}}' "$name")
network=$(docker_local inspect --format '{{.HostConfig.NetworkMode}}' "$name")
probe=$(docker_local inspect --format '{{json .Config.Healthcheck.Test}}' "$name")
port_bindings=$(docker_local inspect --format '{{len .HostConfig.PortBindings}}' "$name")
if [[ "$project" != kursavio-local || "$workdir" != /workspace/scratch/* ||
      "$network" != supabase_network_kursavio-local || "$port_bindings" != 0 ||
      "$probe" != '["CMD-SHELL","exec wget --no-verbose --tries=1 --spider http://127.0.0.1:5000/status"]' ]]; then
  printf '%s\n' 'Odmowa zmiany poza znanym lokalnym kontenerem Supabase.' >&2
  exit 1
fi

docker_local exec "$name" wget -Y off --no-verbose --tries=1 --spider http://127.0.0.1:5000/status
docker_local exec -i "$name" sh -ec '
  test "$(readlink /usr/bin/wget)" = /bin/busybox
  case "$PATH" in /usr/local/sbin:/usr/local/bin:*) ;; *) exit 1 ;; esac
  test ! -e /usr/local/sbin/wget
  tmp=$(mktemp /usr/local/bin/.kursavio-wget.XXXXXX)
  trap "rm -f -- \"$tmp\"" EXIT
  cat > "$tmp"
  chmod 755 "$tmp"
  target=/usr/local/bin/wget
  test ! -L "$target"
  if test -e "$target"; then
    cmp -s "$tmp" "$target"
  else
    ln "$tmp" "$target"
  fi
' <<'SHIM'
#!/bin/sh
if [ "$#" -eq 4 ] && [ "$1" = --no-verbose ] && [ "$2" = --tries=1 ] &&
   [ "$3" = --spider ] && [ "$4" = http://127.0.0.1:5000/status ]; then
  exec /usr/bin/wget -Y off "$@"
fi
exec /usr/bin/wget "$@"
SHIM

for attempt in $(seq 1 15); do
  status=$(docker_local inspect --format '{{.State.Health.Status}}' "$name")
  if [[ "$status" == healthy ]]; then
    printf '%s\n' 'Storage healthy. Kontrola Dockera używa pętli zwrotnej.'
    exit 0
  fi
  sleep 2
done
printf '%s\n' 'Kontrola Dockera nie przeszła w wyznaczonym czasie.' >&2
exit 1
