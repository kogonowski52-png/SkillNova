#!/usr/bin/env bash
set -euo pipefail
umask 077
domain=${1:?}
lineage=${2:?}
target=${3:?}
[[ "$domain" =~ ^[a-zA-Z0-9][a-zA-Z0-9.-]+$ && -d "$target" ]]
openssl x509 -in "$lineage/fullchain.pem" -noout -checkhost "$domain"
openssl x509 -in "$lineage/fullchain.pem" -noout -checkend 3600
certificate=$(openssl x509 -in "$lineage/fullchain.pem" -pubkey -noout)
key=$(openssl pkey -in "$lineage/privkey.pem" -pubout)
[[ "$certificate" == "$key" ]]
for file in fullchain.pem privkey.pem; do
  tmp=$(mktemp "$target/.$file.XXXXXX")
  install -m 600 "$lineage/$file" "$tmp"
  mv -fT "$tmp" "$target/$file"
done
