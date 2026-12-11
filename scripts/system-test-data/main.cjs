"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const { createContext } = require("./runtime.cjs");
const { buildManifest } = require("./manifest.cjs");
const { seedIdentities, seedOrganizations } = require("./identity.cjs");
const { seedRegistrations } = require("./registration.cjs");
const { prepareCompetitions, advanceTest04 } = require("./competition.cjs");
const { verifyInitialData, verifyRuntimeAccess, verifyPermissions } = require("./verify.cjs");
const { drainSeedMail } = require("./reset.cjs");
const { containerEnv, connectDocker } = require("../data-mode/docker.cjs");
const { PROJECT, readState, invariant } = require("../data-mode/targets.cjs");
const { ingressClosed } = require("../data-mode/ui.cjs");

const tournamentKeys = ["TEST01", "TEST02", "TEST03", "TEST04"];

async function seedManagedDemo(root, assertActivation, runId, resume = false) {
  const mode = readState(root);
  invariant(mode.phase === "seeding" && mode.requestedMode === "demo", "Only the managed Demo setup can seed");
  const docker = connectDocker(root);
  async function assertManagedSeed() {
    assertActivation();
    const auth=containerEnv(docker.container("auth-service"));
    const notification=containerEnv(docker.container("notification-service"));
    invariant(auth.SFL_DATA_MODE==="demo" && auth.NODE_ENV==="test" &&
      notification.SFL_DATA_MODE==="demo" && notification.NODE_ENV==="test" &&
      notification.MAIL_DELIVERY_MODE==="disabled" &&
      !Object.keys(notification).some(key=>key.startsWith("SMTP_")&&notification[key]) &&
      (!docker.container("web-client").State.Running || ingressClosed(root)),
    "The Demo seed boundary is not in place");
    const web = docker.container("web-client");
    if (web.State.Running) {
      const port = web.NetworkSettings.Ports["80/tcp"]?.find(binding => binding.HostIp === "127.0.0.1")?.HostPort;
      invariant(port && containerEnv(web).SFL_DEMO_UI_BRIDGE === "1", "Web is not the fixed maintenance ingress");
      const response = await fetch(`http://127.0.0.1:${port}/api/users/system-demo/status`, { signal: AbortSignal.timeout(5000) });
      const body = await response.json();
      invariant(response.status === 503 && body.error?.code === "DEMO_RUNTIME_MAINTENANCE", "Public business API was not fenced during seed");
    }
  }
  await assertManagedSeed();
  const ctx=await createContext(root,{runId,resume});
  ctx.assertManagedSeed=assertManagedSeed;
  ctx.seedMailBoundaryVerified=true;
  ctx.manifest=buildManifest(root,ctx.state.baseDate ? {baseDate:ctx.state.baseDate} : undefined);
  ctx.state.baseDate=ctx.manifest.baseDate;
  ctx.state.runtimeSnapshot={project:PROJECT,mode:"demo"};
  ctx.state.resetSafety={...ctx.state.resetSafety,preflightComplete:true,resetComplete:true,seedModeActive:true,frontendPausedDuringSeed:true};
  await ctx.save();

  async function stage(name, operation) {
    if (ctx.state.completedStages.includes(name)) return;
    ctx.state.activeStage=name;
    ctx.log("Bắt đầu "+name);
    await ctx.save();
    await operation();
    ctx.state.completedStages.push(name);
    await ctx.save();
  }

  try {
    await stage("identities",()=>seedIdentities(ctx));
    await stage("organizations",()=>seedOrganizations(ctx));
    await stage("tournaments",()=>prepareCompetitions(ctx,tournamentKeys));
    await stage("registrations",()=>seedRegistrations(ctx,tournamentKeys));
    await stage("test04-history",()=>advanceTest04(ctx));
    const finalMatchId=ctx.state.finalMatchId??ctx.state.finalMatch?.matchId;
    invariant(finalMatchId,"No protected manual final was verified");
    await fs.writeFile(path.join(ctx.privateDir,"protected-fixtures.json"),
      JSON.stringify({schemaVersion:2,namespace:ctx.manifest.namespace,deniedMatchIds:[finalMatchId]},null,2),{mode:0o600});
    await stage("invariants",()=>verifyInitialData(ctx));
    await stage("mail-drain",()=>drainSeedMail(ctx));
    ctx.state.finalStatus="DỮ LIỆU ĐÃ TẠO — CHỜ XÁC MINH RUNTIME";
    ctx.state.error=null;
    ctx.state.resetSafety.seedModeActive=false;
    await ctx.save();
    return {runId:ctx.runId,accounts:ctx.manifest.expected.accounts,teams:ctx.manifest.expected.teams,
      tournaments:ctx.manifest.expected.tournaments,registrations:ctx.manifest.expected.mainRegistrations,
      rosterRows:ctx.manifest.expected.mainRosterRows,finalMatchId,verifiedStages:ctx.state.completedStages};
  } catch(error) {
    // The coordinator stops Demo on error. Keep the outbox for resume: normal
    // Demo also has no SMTP credentials and cannot deliver fixture email.
    ctx.state.error=error.message;
    ctx.state.finalStatus="DỪNG — CHƯA HOÀN TẤT";
    await ctx.save();
    throw error;
  } finally { await ctx.closePools(); }
}

async function verifySeed(root, runId, {fixture,fast=false}={}) {
  invariant(/^[0-9]+$/.test(runId ?? ""),"No verified managed Demo run to check");
  const ctx=await createContext(root,{runId,resume:true});
  try {
    if (fixture) ctx.state=fixture;
    if (fast) ctx.save=async()=>{};
    ctx.manifest=buildManifest(root,{baseDate:ctx.state.baseDate});
    const auth = containerEnv(connectDocker(root).container("auth-service"));
    invariant(auth.SFL_DATA_MODE === "demo" && auth.EMAIL_VERIFICATION_REQUIRED === "true",
      "Normal Demo authentication must be restored before access verification");
    ctx.state.resetSafety.runtimeConfigurationRestored = true;
    ctx.state.resetSafety.originalRuntimeEnvironmentVerified = true;
    ctx.state.resetSafety.seedModeActive = false;
    await verifyInitialData(ctx);
    if (!fast) await verifyRuntimeAccess(ctx);
    await verifyPermissions(ctx);
    if (fast) {
      for (const key of ["TEST01","TEST02","TEST03"]) {
        const id=ctx.state.tournaments[key].id;
        const [control,{tournament}]=await Promise.all([
          ctx.api("btc","GET",`/tournaments/${id}/registration-control`),
          ctx.api("btc","GET",`/tournaments/${id}`),
        ]);
        invariant(control.enabled && control.canClose && tournament.registrationPeriods?.some(period=>
          Date.parse(period.startDate)<=Date.now() && Date.parse(period.endDate)>=Date.now()),"Snapshot registration window is not open: "+key);
      }
    }
    ctx.state.finalStatus = "HOÀN TẤT BỘ KIỂM THỬ CHÍNH THỨC";
    await ctx.save();
    console.log("Official Demo fixture, access and permissions verified.");
    return fast ? { dataVerified:true, permissions:ctx.state.verification.permissions.total }
      : { successfulLogins:ctx.state.verification.access.successful, permissions:ctx.state.verification.permissions.total };
  } finally { await ctx.closePools(); }
}

if (require.main === module) {
  const root=path.resolve(__dirname,"../..");
  const args=process.argv.slice(2);
  if (args[0] === "--verify-managed" && args.length===2) {
    verifySeed(root,args[1]).catch(error=>{ console.error(error.message); process.exitCode=1; });
  } else {
    console.error("Legacy seed entrypoint is blocked. Use the managed Demo setup script.");
    process.exitCode=1;
  }
}
module.exports={seedManagedDemo,verifySeed};
