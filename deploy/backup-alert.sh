#!/usr/bin/env bash
set -euo pipefail
logger -p user.err -t kursavio-backup 'Kopia Kursavio nie powiodła się. Sprawdź kursavio-backup.service.'
recipient=${KURSAVIO_BACKUP_ALERT_TO:-}
if [[ "$recipient" =~ ^[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+$ ]]; then
  printf 'To: %s\nSubject: Kursavio - blad kopii stagingu\n\nSprawdz log kursavio-backup.service.\n' "$recipient" |
    "${KURSAVIO_BACKUP_SENDMAIL:-/usr/sbin/sendmail}" -t
fi
