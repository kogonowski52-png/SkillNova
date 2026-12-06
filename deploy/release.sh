#!/usr/bin/env bash
set -euo pipefail
umask 077
source "$(dirname -- "$0")/common.sh"
: "${KURSAVIO_DEPLOY_REPORT_DIR:?}"
target=$(realpath -e "$KURSAVIO_DEPLOY_REPORT_DIR")
[[ "$target/" != "$root/"* && "$(stat -c '%a' "$target")" == 700 ]]
report=$(mktemp "$target/staging-$(date -u +%Y%m%dT%H%M%SZ).XXXXXX.log")
exec > >(tee -a "$report") 2>&1
trap 'printf "Status %s\n" "$?"' EXIT
smoke() {
  compose exec -T app node -e '
    Promise.all(["/api/health","/api/readiness","/kursy"].map(async path => {
      const r=await fetch("http://127.0.0.1:3000"+path, {signal:AbortSignal.timeout(6000)});
      if (!r.ok || !r.headers.get("x-robots-tag")?.includes("noindex")) throw Error(path+" "+r.status);
      await r.body?.cancel();
      console.log(path+" "+r.status);
    })).catch(e=>{ console.error(e.message); process.exitCode=1; });
  '
}
case "${1:-}" in
  smoke) smoke ;;
  apply)
    [[ "${2:-}" == --staging-approved ]]
    if [[ "$KURSAVIO_VARIANT" == external ]]; then
      [[ -n "${KURSAVIO_RESTORE_POINT:-}" && "$KURSAVIO_RESTORE_POINT" =~ ^[a-zA-Z0-9._-]+$ ]]
      printf 'Punkt odtworzenia dostawcy %s\n' "$KURSAVIO_RESTORE_POINT"
    fi
    revision=$(git rev-parse HEAD)
    compose pull app
    image=$(compose config --format json | node -pe 'JSON.parse(require("fs").readFileSync(0)).services.app.image')
    [[ $(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$image") == "$revision" ]]
    printf 'Stan kodu %s\n' "$revision"
    prior=$(compose ps --status running --services)
    for service in edge app studio-worker; do
      if grep -Fxq "$service" <<< "$prior"; then compose stop "$service"; fi
    done
    bash deploy/backup.sh
    bash deploy/migrate.sh --staging-approved
    compose up -d --wait --wait-timeout 120 app edge monitor
    smoke
    if grep -Fxq studio-worker <<< "$prior"; then
      compose --profile studio up -d --no-deps studio-worker
    fi
    ;;
  rollback-app)
    [[ "${2:-}" == --schema-compatible ]]
    # KURSAVIO_STACK_ENV should point to the previously reviewed image version.
    compose up -d --wait --wait-timeout 120 --no-deps app edge monitor
    smoke
    ;;
  *) printf '%s\n' 'Użycie: release.sh smoke|apply --staging-approved|rollback-app --schema-compatible' >&2; exit 2 ;;
esac
