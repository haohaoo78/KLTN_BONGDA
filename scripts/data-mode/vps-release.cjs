"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { invariant } = require("./targets.cjs");

const images = {
  "auth-service":"AUTH", "organization-service":"ORGANIZATION", "tournament-service":"TOURNAMENT",
  "match-service":"MATCH", "notification-service":"NOTIFICATION", "api-gateway":"GATEWAY", "web-client":"WEB",
};

function releaseContext(codeRoot, pending = false) {
  const releases = path.dirname(codeRoot);
  const deploy = path.dirname(releases);
  if (path.basename(releases) !== "releases" || path.basename(deploy) !== ".deploy") return null;
  const revision = path.basename(codeRoot);
  invariant(process.platform === "linux" && process.getuid() === 0 && /^[0-9a-f]{40}$/.test(revision),
    "VPS Demo requires a root-operated signed Linux release");
  const read = file => fs.readFileSync(file,"utf8").trim();
  invariant(fs.realpathSync(codeRoot) === codeRoot &&
    read(path.join(deploy,pending ? "operation.pending" : "current")) === revision &&
    read(path.join(codeRoot,"release-commit")) === revision &&
    (pending || fs.lstatSync(path.join(deploy,"verified",revision)).isFile()),
  "VPS Demo must use the active verified release or the pending signed deployment");
  const rows = read(path.join(codeRoot,"images.lock")).split("\n").map(line=>line.trim().split(/\s+/));
  const refs = Object.fromEntries(rows);
  invariant(rows.length === Object.keys(images).length && Object.keys(refs).length === rows.length,
    "Invalid release image lock");
  const composeEnv = { SFL_RELEASE_DIR:codeRoot };
  for (const [service,variable] of Object.entries(images)) {
    const ref = refs[service];
    invariant(new RegExp(`^ghcr\\.io/[a-z0-9._-]+/[a-z0-9._-]+/${service}@sha256:[a-f0-9]{64}$`).test(ref ?? ""),
      `Invalid release image for ${service}`);
    composeEnv[`SFL_${variable}_IMAGE`]=ref;
  }
  return { root:path.dirname(deploy), revision, refs, composeEnv,
    composeFiles:[path.join(codeRoot,"docker-compose.yml"),path.join(codeRoot,"docker-compose.vps.yml")] };
}

function assertManagedReal(state, revision) {
  invariant(state.phase === "active" && state.activeMode === "real" && state.requestedMode === "real" &&
    state.release === revision && Number.isSafeInteger(state.modeEpoch) && state.modeEpoch > 0 &&
    !state.pendingSeedRun && !state.snapshotResetPending && !state.privateVerifier && !state.recoveryFailure,
  "Managed deploy requires active Real with no unfinished Demo operation");
}

function assertHostBindings(container, port) {
  const bindings=container.HostConfig.PortBindings ?? {};
  const all=Object.values(bindings).flat().filter(Boolean);
  invariant(container.HostConfig.NetworkMode !== "host" && !container.HostConfig.PublishAllPorts &&
    (port ? all.length===1 && bindings["80/tcp"]?.[0]?.HostIp==="127.0.0.1" &&
      bindings["80/tcp"][0].HostPort===String(port) : all.length===0),
  "Unexpected VPS ingress mapping; refusing to start the runtime");
}

module.exports = { releaseContext, assertHostBindings, assertManagedReal };
