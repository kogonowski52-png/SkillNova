#!/usr/bin/env bash
# Upload, read back and validate an encrypted bundle before publishing its name.
set -euo pipefail
umask 077
: "${KURSAVIO_BACKUP_SFTP:?}" "${KURSAVIO_BACKUP_REMOTE_DIR:?}"
bundle=$(realpath -e "${1:?}")
directory=$(realpath -e "${2:?}")
name=${bundle##*/}
[[ "$name" =~ ^kursavio-stage-[0-9]{8}T[0-9]{6}Z\.cms$ &&
   "$KURSAVIO_BACKUP_SFTP" =~ ^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$ &&
   "$KURSAVIO_BACKUP_REMOTE_DIR" =~ ^/[a-zA-Z0-9._/-]+$ && "$KURSAVIO_BACKUP_REMOTE_DIR" != *..* &&
   "$bundle" != *\"* && "$directory" != *\"* &&
   "$bundle" != *$'\n'* && "$directory" != *$'\n'* && ! -e "$directory/remote.cms" ]]
manifest="$bundle.sha256"
digest=$(sha256sum < "$bundle" | cut -d' ' -f1)
[[ "$(cat "$manifest")" == "$digest  $name" ]]
connection=(sftp -q -b - -oBatchMode=yes -oStrictHostKeyChecking=yes)
if [[ -n "${KURSAVIO_BACKUP_SSH_CONFIG:-}" ]]; then
  connection+=(-F "$KURSAVIO_BACKUP_SSH_CONFIG")
fi
"${connection[@]}" "$KURSAVIO_BACKUP_SFTP" <<SFTP
cd "$KURSAVIO_BACKUP_REMOTE_DIR"
put "$bundle" "$name.part"
get "$name.part" "$directory/remote.cms"
SFTP
[[ $(sha256sum < "$directory/remote.cms" | cut -d' ' -f1) == "$digest" ]]
"${connection[@]}" "$KURSAVIO_BACKUP_SFTP" <<SFTP
cd "$KURSAVIO_BACKUP_REMOTE_DIR"
put "$manifest" "$name.sha256.part"
rename "$name.part" "$name"
rename "$name.sha256.part" "$name.sha256"
SFTP
