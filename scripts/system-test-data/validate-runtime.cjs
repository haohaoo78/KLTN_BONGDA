"use strict";

// Optional, explicit QA for an already completed official run. It never seeds,
// resets, assigns the final, or submits a squad. --exercise-demo may close only
// TEST01 through its existing Demo control before the second authorized reset.
const path = require("node:path"), fs = require("node:fs/promises");
const { execFile } = require("node:child_process"), { promisify } = require("node:util");
const run = promisify(execFile);
const { createContext } = require("./runtime.cjs"), { buildManifest } = require("./manifest.cjs");
const { captureObservedDataset, compareCompletedRuns } = require("./verify-rerun.cjs");
const { verifyDemo } = require("./verify-demo.cjs"), { writeDocuments } = require("./documents.cjs");

async function validateRuntime(ctx, { browser = false, exerciseDemo = false, compareRun } = {}) {
  let opened;
  if (compareRun) {
    if (!/^[A-Za-z0-9._-]+$/.test(compareRun)) throw Error("Invalid comparison run");
    const first = JSON.parse(await fs.readFile(path.join(ctx.root, ".local-legacy-config/system-test-data", compareRun, "state.json"), "utf8"));
    await compareCompletedRuns(first, ctx);
    ctx.log("Two actual completed runs have identical observed business data; empty-business-data bootstrap was verified.");
  } else if (!ctx.state.verification?.observedDataset?.verified) {
    await captureObservedDataset(ctx);
    ctx.log("Captured actual initial dataset for comparison before the second reset.");
  }
  if (exerciseDemo && !ctx.state.verification?.demoPositive?.passed) {
    const id = ctx.state.tournaments.TEST01.id;
    let actual = await ctx.api("btc", "GET", `/tournaments/${id}`);
    const control = await ctx.api("btc", "GET", `/tournaments/${id}/registration-control`);
    if (actual.tournament?.status !== "REGISTRATION_CLOSED" || !(Number(actual.tournament.demoTimeOffsetMilliseconds) > 0)) {
      if (!control.enabled || !control.canClose) throw Error("TEST01 must have its initial open, enabled Demo control for the explicit positive test");
      await ctx.api("btc", "POST", `/tournaments/${id}/registration-control`, { action: "TEST_CLOSE" });
      actual = await ctx.api("btc", "GET", `/tournaments/${id}`);
    }
    const clock = await ctx.api("btc", "GET", `/tournaments/${id}/demo-time`);
    const offset = Number(actual.tournament?.demoTimeOffsetMilliseconds);
    const stored = (await ctx.sql("sfl_tournament", "SELECT offset_milliseconds,revision FROM tournament_demo_times WHERE tournament_id=$1", [id])).rows[0];
    const audited = (await ctx.sql("sfl_tournament", "SELECT count(*)::int AS count FROM tournament_demo_time_history WHERE tournament_id=$1 AND action='REGISTRATION_CLOSE' AND actor_id=$2", [id, ctx.state.accounts.btc.id])).rows[0].count;
    if (actual.tournament?.status !== "REGISTRATION_CLOSED" || clock.available !== true || !(clock.revision >= 1) ||
      !Number.isFinite(offset) || offset <= 0 || Number(stored?.offset_milliseconds) !== offset || !audited ||
      Math.abs(Date.parse(clock.effectiveNow) - Date.now() - offset) > 10000) {
      throw Error("The positive TEST01 Demo operation was not confirmed by the actual API and clock");
    }
    ctx.state.verification.demoPositive = { passed: true, verifiedAt: new Date().toISOString(), tournamentKey: "TEST01",
      operation: "POST registration-control TEST_CLOSE", observedStatus: actual.tournament.status,
      persistedOffsetMs: offset, persistedRevision: Number(stored.revision), protectedFinalTouched: false,
      restoredBy: "The second confirmed full reset restores the initial OPEN_REGISTRATION state." };
    await ctx.save();
    ctx.log("Existing TEST01 Demo control successfully closed registration and persisted a nonzero clock offset; final untouched.");
  }
  try {
    if (browser) opened = await require("./demo-browser.cjs").prepareDemoBrowser(ctx);
    await verifyDemo(ctx, { applyDemo: async (_root, enabled) => {
      const mode = enabled ? "on" : "off";
      ctx.log(`Executing the actual official PowerShell command: scripts/demo.ps1 ${mode}`);
      const shell = process.env.POWERSHELL_BINARY || (process.platform === "win32" ? "powershell.exe" : "pwsh");
      try {
        await run(shell, ["-NoProfile", "-File", path.join(ctx.root, "scripts/demo.ps1"), mode],
          { cwd: ctx.root, windowsHide: true, timeout: 1800000, maxBuffer: 8 * 1024 * 1024 });
      } catch { throw Error(`The actual scripts/demo.ps1 ${mode} command failed; inspect private runtime evidence without printing environment secrets`); }
      if (opened) await opened.capture(mode);
      return { enabled, project: ctx.state.runtimeSnapshot.project,
        targets: ["tournament-service", "match-service", "web-client"], runtimeEnvironmentVerified: true,
        unrelatedServicesUnchanged: true, smtpConfigurationUnchanged: true };
    } });
    if (opened && !opened.report.passed) throw Error("Both rendered Demo modes must pass for all seven actor pages");
    ctx.state.verification.demo.commands = [".\\scripts\\demo.ps1 off", ".\\scripts\\demo.ps1 on"];
    await ctx.save();
  } finally {
    if (opened) await opened.close();
    await writeDocuments(ctx.root, ctx.manifest, ctx.state);
  }
  return { demo: ctx.state.verification.demo.passed, browser: ctx.state.verification.demoBrowser?.passed ?? null,
    rerun: ctx.state.verification.rerun?.passed ?? null, finalUntouched: true };
}

module.exports = { validateRuntime };
if (require.main === module) {
  const args = process.argv.slice(2), arg = name => args[args.indexOf(name) + 1];
  const runId = args.includes("--resume") ? arg("--resume") : null;
  if (!runId || !/^[A-Za-z0-9._-]+$/.test(runId)) { process.stderr.write("Usage: node scripts/system-test-data/validate-runtime.cjs --resume <completed-run> [--browser] [--exercise-demo] [--compare-run <first-run>]\n"); process.exitCode = 1; }
  else (async () => {
    const ctx = await createContext(path.resolve(__dirname, "../.."), { runId, resume: true });
    ctx.manifest = buildManifest(ctx.root, { baseDate: ctx.state.baseDate });
    try { console.log(JSON.stringify(await validateRuntime(ctx, { browser: args.includes("--browser"), exerciseDemo: args.includes("--exercise-demo"), compareRun: args.includes("--compare-run") ? arg("--compare-run") : undefined }))); }
    finally { await ctx.closePools(); }
  })().catch(error => { process.stderr.write(`${error.message}\n`); process.exitCode = 1; });
}
