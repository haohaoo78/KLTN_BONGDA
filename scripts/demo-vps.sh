#!/usr/bin/env bash
set -euo pipefail
umask 077

release=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
command=${1:-status}
case "$command" in
  status|preflight|demo-admin-id|configure|watch|initialize|on|off|recover-real|snapshot-check|snapshot-reset|snapshot-recover) ;;
  *) printf '%s\n' 'Unknown VPS Demo command.' >&2; exit 2 ;;
esac
if (($#)); then shift; fi

node -e '
const {releaseContext} = require(process.argv[1]+"/scripts/data-mode/vps-release.cjs");
if (+process.versions.node.split(".")[0] < 20 || !releaseContext(process.argv[1]))
  throw Error("Use Node 20+ and the active signed VPS release");
' "$release"
case "$command" in
  preflight)
    command -v docker >/dev/null
    command -v flock >/dev/null
    node -e '
      const r=require("node:module").createRequire(process.argv[1]+"/demo-runtime/package.json");
      r("pg"); r("bcryptjs");
      require(process.argv[1]+"/scripts/system-test-data/verify.cjs").checkVerifierDependencies();
      const release=require(process.argv[1]+"/scripts/data-mode/vps-release.cjs").releaseContext(process.argv[1]);
      const docker=require(process.argv[1]+"/scripts/data-mode/docker.cjs").connectDocker(release.root);
      const {postgres}=require(process.argv[1]+"/scripts/data-mode/backup.cjs");
      if (!postgres(docker).container.NetworkSettings.Ports["5432/tcp"]?.some(b=>b.HostIp==="127.0.0.1"))
        throw Error("Missing private PostgreSQL loopback binding");
      console.log("Verified signed release, runner dependencies and private PostgreSQL binding");
    ' "$release"
    ;;
  demo-admin-id)
    node -e 'const m=require(process.argv[1]+"/scripts/system-test-data/manifest.cjs").buildManifest(process.argv[1]); console.log(m.accounts.find(a=>a.key==="admin").id);' "$release"
    ;;
  configure|watch)
    exec node "$release/scripts/demo-ui.cjs" "$command" "$@"
    ;;
  initialize)
    [[ $# -eq 0 ]] || { echo 'Initialize accepts no arguments and never reseeds a live Demo.' >&2; exit 2; }
    exec node "$release/scripts/data-mode.cjs" setup --capture-snapshot --skip-build --initialize-only
    ;;
  *)
    exec node "$release/scripts/data-mode.cjs" "$command" "$@"
    ;;
esac
