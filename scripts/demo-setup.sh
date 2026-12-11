#!/usr/bin/env bash
set -euo pipefail
umask 077

case "${1:---help}" in
  --help|-h) printf '%s\n' 'Usage: bash scripts/demo-setup.sh --check | --execute [--skip-build] [--confirm PHRASE] | --resume RUN_ID | --verify'; exit 0 ;;
esac
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
[[ "$(uname -s)" == Linux && -S /var/run/docker.sock ]] || {
  printf '%s\n' 'Run on the private Linux Docker host.' >&2
  exit 1
}
case "${1:---help}" in
  --check) shift; exec node scripts/data-mode.cjs inventory "$@" ;;
  --execute) shift; exec node scripts/data-mode.cjs setup "$@" ;;
  --resume) shift; exec node scripts/data-mode.cjs setup --resume "$@" ;;
  --verify) shift; exec node scripts/data-mode.cjs verify-fixture "$@" ;;
  *) printf '%s\n' 'Unknown argument. Legacy reset/resume paths are unavailable.' >&2; exit 2 ;;
esac
