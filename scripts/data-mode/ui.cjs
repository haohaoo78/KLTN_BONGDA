"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { privatePaths, readState, invariant } = require("./targets.cjs");

const ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const actions = { on: "real", off: "demo", reset: "demo" };
const paths = root => {
  const dir = path.join(privatePaths(root).directory, "ui");
  return {
    dir, public: path.join(dir, "public"), inbox: path.join(dir, "inbox"),
    ledger: path.join(dir, "ledger"), maintenance: path.join(dir, "public", "maintenance"),
    demoAccess: path.join(dir, "public", "demo-access-required"),
    vpsStatus: path.join(dir, "public", "vps-managed"),
    demoPasswordFile: path.join(dir, "public", "demo-access.htpasswd"),
    vpsDemoPassword: path.join(dir, "vps-demo-access.txt"),
    policy: mode => path.join(dir, mode, "policy"),
  };
};
const read = file => JSON.parse(fs.readFileSync(file, "utf8"));
const enabled = root => ["real", "demo"].every(mode => fs.existsSync(path.join(paths(root).policy(mode), "operator.json")));

function fence(root, closed) {
  if (!enabled(root)) return;
  const file = paths(root).maintenance;
  if (closed) fs.closeSync(fs.openSync(file, "a", 0o600));
  else fs.rmSync(file, { force: true });
}

function ingressClosed(root) {
  return enabled(root) && fs.existsSync(paths(root).maintenance);
}

function restrictVpsDemo(root, enabled) {
  const files=paths(root);
  if (enabled) {
    invariant(fs.existsSync(files.vpsStatus) && fs.existsSync(files.demoPasswordFile),
      "Configure the HTTPS Demo access gate before switching");
    fs.closeSync(fs.openSync(files.demoAccess,"a",0o600));
  } else {
    fs.rmSync(files.demoAccess,{force:true});
  }
}

function assertRequestState(request, state) {
  invariant(Object.hasOwn(actions, request.action) && state.phase === "active" &&
    actions[request.action] === request.mode && request.mode === state.activeMode &&
    request.epoch === state.modeEpoch && (request.action === "off" || state.demoReady),
  "UI request no longer matches the active mode");
}

function progress(root, state) {
  const known = ["identities","organizations","tournaments","registrations","test04-history","invariants","mail-drain"];
  const checkpoint = /^\d{17}$/.test(state.pendingSeedRun ?? "") ? state.pendingSeedRun : null;
  let stage = null;
  if (state.operationStage === "seed" && checkpoint) {
    try {
      const value = read(path.join(root, ".local-legacy-config", "system-test-data", checkpoint, "state.json")).activeStage;
      if (known.includes(value)) stage = value;
    } catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  return { stage: stage ?? state.operationStage ?? state.phase, checkpoint };
}

function status(root, operation, heartbeat) {
  const state = readState(root);
  return {
    mode: state.activeMode, requestedMode: state.requestedMode, epoch: state.modeEpoch,
    phase: state.phase, maintenance: ingressClosed(root), demoReady: Boolean(state.demoReady),
    resetAt: state.lastResetAt ?? null, heartbeat,
    operation: operation ? {
      id: operation.id, action: operation.action, status: operation.status,
      startedAt: operation.startedAt, endedAt: operation.endedAt ?? null,
      error: operation.error ?? null, stages: operation.stages ?? [],
    } : null,
    ...progress(root, state),
    ...(operation?.status === "running" && !ingressClosed(root) ? { stage: "queued" } : {}),
  };
}

module.exports = { ID, actions, paths, read, enabled, fence, ingressClosed, assertRequestState, status, restrictVpsDemo };
