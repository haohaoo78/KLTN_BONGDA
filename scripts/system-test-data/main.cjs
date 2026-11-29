"use strict";
const path=require("node:path"),fs=require("node:fs/promises");
const {buildManifest}=require("./manifest.cjs"),{createContext}=require("./runtime.cjs"),{writeDocuments}=require("./documents.cjs");
const reset=require("./reset.cjs"),identity=require("./identity.cjs"),registration=require("./registration.cjs"),competition=require("./competition.cjs");
async function main(){
 const root=path.resolve(__dirname,"../.."),args=process.argv.slice(2),resumeIndex=args.indexOf("--resume"),runId=resumeIndex<0?undefined:args[resumeIndex+1];
 if(!args.includes("--execute")&&!runId){const manifest=buildManifest(root);await writeDocuments(root,manifest);console.log(JSON.stringify({mode:"DESIGN_ONLY",counts:manifest.expected,command:"powershell -NoProfile -File scripts/test-seeds/Reset-OfficialSystemTestData.ps1 -Execute"},null,2));return;}
 if(runId&&!/^[A-Za-z0-9._-]+$/.test(runId))throw Error("Invalid resume run ID");
 const ctx=await createContext(root,{runId,resume:!!runId});let success=false;
 if(args.includes("--verify-only")||args.includes("--runtime-only")){
  if(!runId)throw Error("--verify-only requires --resume with an existing run");
  const verify=require("./verify.cjs");
  try{if(!args.includes("--runtime-only"))await verify.verifyInitialData(ctx);const access=await(args.includes("--reuse-login-evidence")?verify.verifyRuntimeAccessTargeted(ctx):verify.verifyRuntimeAccess(ctx));ctx.state.finalStatus=access.passed===false?"KHỞI TẠO HOÀN TẤT — CÒN GIỚI HẠN KIỂM TRA PHÂN QUYỀN":"KHỞI TẠO HOÀN TẤT — CHƯA THỰC HIỆN E2E GIẢI";ctx.state.completedStages=[...new Set([...ctx.state.completedStages,"runtime-access"])];delete ctx.state.error;}
  catch(error){ctx.state.error=error.message;ctx.state.finalStatus="DỮ LIỆU ĐÃ TẠO — KIỂM TRA CUỐI CÒN LỖI";process.exitCode=1;}
  finally{await ctx.save();await writeDocuments(root,ctx.manifest,ctx.state);await ctx.closePools();}
  ctx.log(ctx.state.finalStatus);return;
 }
 if(runId&&ctx.state.finalStatus?.startsWith("KHỞI TẠO HOÀN TẤT")&&!args.includes("--recover-runtime")){ctx.log("Run đã hoàn tất; không reset, seed hoặc đổi chế độ email lần nữa. Dùng --verify-only nếu chỉ cần đọc/đối soát.");await ctx.closePools();return;}
 const stage=async(key,fn)=>{if(ctx.state.completedStages.includes(key)){ctx.log(`Giữ stage đã hoàn thành: ${key}`);return;}ctx.state.activeStage=key;ctx.log(`Bắt đầu ${key}`);await ctx.save();await fn();ctx.state.completedStages.push(key);await ctx.save();await writeDocuments(root,ctx.manifest,ctx.state);};
 try{
  if(args.includes("--recover-runtime")){await reset.restoreRuntime(ctx,{success:false});await writeDocuments(root,ctx.manifest,ctx.state);return;}
  await writeDocuments(root,ctx.manifest,ctx.state);
  if(!runId){await stage("preflight",()=>reset.preflight(ctx));await stage("backup-reset",()=>reset.backupAndReset(ctx));}
  else if(!ctx.state.resetSafety?.resetComplete)throw Error("Incomplete reset cannot be resumed automatically; use the verified backups and inspect the failed stage.");
  await stage("identities",()=>identity.seedIdentities(ctx));
  if(!ctx.state.resetSafety.seedModeActive)await reset.enterSeedMode(ctx);ctx.seedMailBoundaryVerified=true;ctx.clearSessions();
  await stage("organizations",()=>identity.seedOrganizations(ctx));
  await stage("identity-scenarios",()=>identity.seedIdentityScenarios(ctx));
  await stage("prepare-BDA",()=>competition.prepareCompetitions(ctx,["B","D","A"]));
  await stage("registrations-BD",()=>registration.seedRegistrations(ctx,["B","D"]));
  await stage("registration-scenarios",()=>registration.seedRegistrationScenarios(ctx));
  await stage("prepare-C",()=>competition.prepareCompetitions(ctx,["C"]));
  await stage("registrations-C",()=>registration.seedRegistrations(ctx,["C"]));
  await stage("schedule-referee-C",()=>competition.advanceScheduledCompetitions(ctx));
  await stage("match-preparation-samples",()=>competition.prepareMatchSamples(ctx));
  const verify=require("./verify.cjs");await stage("invariants",()=>verify.verifyInitialData(ctx));await stage("mail-drain",()=>reset.drainSeedMail(ctx));
  success=true;
 }catch(error){ctx.state.errorHistory||=[];if(ctx.state.error&&!ctx.state.errorHistory.some(x=>x.message===ctx.state.error))ctx.state.errorHistory.push({message:ctx.state.error,stage:ctx.state.activeStage});ctx.state.error=String(error.message);ctx.state.errorHistory.push({message:ctx.state.error,stage:ctx.state.activeStage,time:new Date().toISOString()});ctx.state.finalStatus="DỪNG — CHƯA HOÀN TẤT";ctx.log(error.message);await ctx.save();}
 finally{try{const result=await reset.restoreRuntime(ctx,{success});if(success&&!result.running){success=false;ctx.state.error=ctx.state.resetSafety.runtimeStartBlocked||"Runtime restoration did not restart the official applications";}}catch(error){success=false;ctx.state.error=`${ctx.state.error||""}; restoration: ${error.message}`;ctx.log("Khôi phục runtime bị chặn; xem private state và báo cáo, không tự bật SMTP/workers.");}await ctx.save();await writeDocuments(root,ctx.manifest,ctx.state);}
 if(success){const verify=require("./verify.cjs");try{ctx.clearSessions();await stage("runtime-access",()=>verify.verifyRuntimeAccess(ctx));ctx.state.finalStatus=ctx.state.verification?.runtimeAccess?.passed===false?"KHỞI TẠO HOÀN TẤT — CÒN GIỚI HẠN KIỂM TRA PHÂN QUYỀN":"KHỞI TẠO HOÀN TẤT — CHƯA THỰC HIỆN E2E GIẢI";delete ctx.state.error;}catch(error){success=false;ctx.state.error=error.message;ctx.state.finalStatus="DỮ LIỆU ĐÃ TẠO — KIỂM TRA CUỐI CÒN LỖI";}await ctx.save();await writeDocuments(root,ctx.manifest,ctx.state);}
 await ctx.closePools();ctx.log(`Run ${ctx.runId}: ${ctx.state.finalStatus}`);if(!success)process.exitCode=1;
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
