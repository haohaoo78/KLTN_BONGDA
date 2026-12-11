#!/usr/bin/env bash
set -euo pipefail

bundle=${1:?provide the release staging directory}
mkdir -p "$bundle/scripts/data-mode" "$bundle/scripts/system-test-data" \
  "$bundle/services/organization-service/src/db" "$bundle/demo-runtime" "$bundle/packages/shared"
cp -R packages/shared/dist "$bundle/packages/shared/"
cp scripts/data-mode.cjs scripts/demo-ui.cjs scripts/demo-vps.sh "$bundle/scripts/"
cp scripts/data-mode/*.cjs "$bundle/scripts/data-mode/"
for module in calendar competition competition-rules historical-replay identity main manifest operation-bindings organization-outbox-drain registration reset runtime verify; do
  cp "scripts/system-test-data/$module.cjs" "$bundle/scripts/system-test-data/"
done
cp services/organization-service/src/db/institution-catalog.json "$bundle/services/organization-service/src/db/"
cp scripts/vps-demo-runtime/package{,-lock}.json "$bundle/demo-runtime/"
npm ci --prefix "$bundle/demo-runtime" --omit=dev --ignore-scripts --no-audit --no-fund
node -e '
  const root = process.argv[1];
  const verifier = require(root + "/scripts/system-test-data/verify.cjs");
  verifier.checkVerifierDependencies();
  const resolve = require("node:module").createRequire(root + "/demo-runtime/package.json");
  resolve("pg"); resolve("bcryptjs");
  require(root + "/scripts/system-test-data/manifest.cjs").buildManifest(root);
' "$(realpath "$bundle")"
