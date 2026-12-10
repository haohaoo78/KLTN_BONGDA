#!/usr/bin/env bash
set -euo pipefail
umask 077

usage() {
  printf '%s\n' 'Usage: bash scripts/demo-setup.sh --check | --execute | --resume RUN_ID | --verify RUN_ID'
  printf '%s\n' 'Private Linux Docker host only. --check does not back up, stop, or reset services.'
  printf '%s\n' '--execute requires interactive confirmation and backs up before resetting.'
}

case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  --check) [[ $# -eq 1 ]] || { usage >&2; exit 2; }; args=(--inspect-target) ;;
  --execute)
    [[ $# -eq 1 && -t 0 ]] || { usage >&2; exit 2; }
    args=(--execute) ;;
  --resume) [[ $# -eq 2 ]] || { usage >&2; exit 2; }; args=(--execute --resume "$2") ;;
  --verify) [[ $# -eq 2 ]] || { usage >&2; exit 2; }; args=(--verify-only --resume "$2") ;;
  *) usage >&2; exit 2 ;;
esac

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
[[ "$(uname -s)" == Linux && -S /var/run/docker.sock && -f .env ]] || {
  printf '%s\n' 'Run on the Linux Docker host with its standard Unix socket and the configured repository .env.' >&2
  exit 1
}
command -v docker >/dev/null
command -v flock >/dev/null
command -v node >/dev/null
node -e 'if (+process.versions.node.split(".")[0] < 20) process.exit(1)' || {
  printf '%s\n' 'Node.js 20 or later is required.' >&2
  exit 1
}

mkdir -p .local-legacy-config/system-test-data
exec 9>.local-legacy-config/system-test-data/ubuntu-seed.lock
flock -n 9 || { printf '%s\n' 'Another Ubuntu seed command is already running for this repository.' >&2; exit 1; }
exec node scripts/system-test-data/main.cjs --ubuntu-private "${args[@]}"
