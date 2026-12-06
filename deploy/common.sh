#!/usr/bin/env bash
# Sourced by the host automation. Compose reads its own private env file.
root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
cd "$root"
: "${KURSAVIO_STACK_ENV:?Wskaż prywatny plik Docker Compose}"
stack=(docker compose --project-name kursavio-stage --env-file "$KURSAVIO_STACK_ENV" -f deploy/compose.yaml)
case "${KURSAVIO_VARIANT:-}" in
  self-hosted) stack+=(-f deploy/compose.self-hosted.yaml) ;;
  external) ;;
  *) printf '%s\n' 'Ustaw KURSAVIO_VARIANT na self-hosted albo external.' >&2; exit 2 ;;
esac
compose() { "${stack[@]}" "$@"; }
