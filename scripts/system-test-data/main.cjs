"use strict";
const path=require('node:path'),fs=require('node:fs/promises'),readline=require('node:readline/promises');
const {createContext}=require('./runtime.cjs'),{buildManifest}=require('./manifest.cjs'),{writeDocuments}=require('./documents.cjs');
const reset=require('./reset.cjs'),identity=require('./identity.cjs'),registration=require('./registration.cjs'),competition=require('./competition.cjs');
const {applyDemo}=require('../demo-control.cjs');
const argument=(args,name)=>{const i=args.indexOf(name);return i<0?undefined:args[i+1];};
async function main(){
 const root=path.resolve(__dirname,'../..'),args=process.argv.slice(2),runId=argument(args,'--resume'),ubuntu=args.includes('--ubuntu-private');
 if(ubuntu&&process.platform!=='linux')throw Error('Run the Ubuntu seed command directly on the Linux Docker host');
 if(ubuntu&&(args.includes('--prepare')||args.includes('--rebuild-match')))throw Error('Ubuntu uses --inspect-target or reuses the running images; build is not a seed action');
 if(args.includes('--rebuild-match')&&(!runId||!args.includes('--execute')||args.includes('--prepare')||args.includes('--verify-only')))throw Error('--rebuild-match requires an executable resumed run');
 if(runId&&!/^[A-Za-z0-9._-]+$/.test(runId))throw Error('Invalid resume run');
 if(ubuntu&&args.includes('--inspect-target')){
  if(runId||args.includes('--execute')||args.includes('--verify-only'))throw Error('Inspect does not accept execute, resume or verify');
  const ctx=await createContext(root,{ubuntu,inspectOnly:true});
  try{
   const {project}=await reset.inspectTarget(ctx);
   for(const name of ctx.databaseNames)await ctx.sql(name,'SELECT 1 FROM sfl_schema_migrations LIMIT 1');
   ctx.log('Verified '+project+' on the local Unix socket and loopback database ports: '+ctx.databaseNames.join(', ')+'; Redis DB 0. No reset or backup was started.');
  }finally{await ctx.closePools();}
  return;
 }
 if(!args.includes('--execute')&&!args.includes('--prepare')&&!runId){const manifest=buildManifest(root);await writeDocuments(root,manifest);console.log(JSON.stringify({mode:'PLAN_ONLY',counts:manifest.expected,command:'.\\scripts\\demo-setup.ps1'}));return;}
 const ctx=await createContext(root,{runId,resume:Boolean(runId),ubuntu});ctx.state.baseDate??=ctx.manifest.baseDate;
 if(!runId&&ubuntu)ctx.state.ubuntuPrivate=true;
 if(!runId&&!ubuntu)ctx.state.resetPolicy={mode:'NO_BACKUP',runId:ctx.runId,project:'student-football-league',acknowledgedDataLoss:true};
 if(runId){
  if(Boolean(ctx.state.ubuntuPrivate)!==ubuntu)throw Error('Run must resume using the same seed entry point');
  if(ubuntu){
   if(!ctx.state.resetSafety?.resetComplete)throw Error('Ubuntu resume requires a completed reset; inspect the private checkpoint and backup instead');
   await ctx.initDatabase();await reset.assertResetTarget(ctx);
  }
 }
 ctx.manifest=buildManifest(root,{baseDate:ctx.state.baseDate});ctx.state.backupRelative=path.relative(root,ctx.backupDir).replaceAll('\\','/');let success=false,prepared=false;
 if(args.includes('--prepare')&&ctx.state.resetSafety?.resetStarted){await ctx.closePools();throw Error('PrepareOnly cannot resume an already-reset run. Use verification or explicit recovery; no seed action was performed.');}
 // The private checkpoint is authoritative. A temporary lock on an exported
 // guide must not abort an otherwise valid data stage or stop all applications.
 const save=async()=>{await ctx.save();try{await writeDocuments(root,ctx.manifest,ctx.state);if(ctx.state.documentationError){delete ctx.state.documentationError;await ctx.save();}}
  catch(error){ctx.state.documentationError={at:new Date().toISOString(),code:error.code??'DOCUMENT_WRITE_FAILED',message:error.message};await ctx.save();ctx.log('Cảnh báo: chưa cập nhật được tài liệu xuất; checkpoint dữ liệu đã lưu. '+(error.code??'DOCUMENT_WRITE_FAILED'));}};
 const stage=async(key,fn)=>{if(ctx.state.completedStages.includes(key)){ctx.log('Giữ stage đã xác minh: '+key);return;}ctx.state.activeStage=key;ctx.log('Bắt đầu '+key);await save();await fn();ctx.state.completedStages.push(key);await save();};
 const completeRuntime=async()=>{
  // Setup already built/deployed the applications. Reuse those exact images;
  // enabling runtime Demo flags requires no second compilation.
  if(!ubuntu)await stage('demo-on',()=>applyDemo(root,true,{docker:ctx.docker,log:ctx.log,rebuild:false}));
  ctx.clearSessions();const verify=require('./verify.cjs');await stage('access',()=>verify.verifyRuntimeAccess(ctx));if(verify.verifyPermissions)await stage('permissions',()=>verify.verifyPermissions(ctx));
  ctx.state.finalStatus='HOÀN TẤT BỘ KIỂM THỬ CHÍNH THỨC';delete ctx.state.error;await save();
 };
 if(args.includes('--execute')&&ctx.state.completedStages.includes('mail-drain')&&ctx.state.resetSafety?.originalRuntimeEnvironmentVerified){
  try{await completeRuntime();}catch(error){ctx.state.error=error.message;ctx.state.finalStatus='DỮ LIỆU ĐÃ TẠO — KIỂM TRA CUỐI CÒN LỖI';process.exitCode=1;await save();}finally{await ctx.closePools();}return;
 }
 try{
  if(args.includes('--rebuild-match'))await reset.rebuildMatchForResume(ctx);
  if(args.includes('--verify-only')){prepared=true;const verify=require('./verify.cjs');await verify.verifyInitialData(ctx);await verify.verifyRuntimeAccess(ctx);if(verify.verifyPermissions)await verify.verifyPermissions(ctx);await save();return;}
  if(ctx.state.finalStatus==='HOÀN TẤT BỘ KIỂM THỬ CHÍNH THỨC'){prepared=true;ctx.log('Run đã hoàn tất; không tự reset hoặc seed lại. Chạy lệnh chính thức không -ResumeRun để tạo lượt reset mới, không backup.');return;}
  if(!ctx.state.resetSafety?.resetStarted){
   await stage('preflight',()=>reset.preflight(ctx));
   const noBackup=reset.isNoBackupReset(ctx);
   if(!noBackup&&!ubuntu)await stage('backup',()=>reset.backupCurrentData(ctx));
   const plan={runId:ctx.runId,project:ctx.state.runtimeSnapshot.project,databases:ctx.databaseNames,redisDatabase:0,backup:noBackup?null:ctx.state.backupRelative,withoutBackup:noBackup,outsideDatabasesPreserved:ctx.state.resetSafety.outsideOfficialDatabaseCount,confirmation:reset.resetConfirmationPhrase(ctx),schemaAndVolumesPreserved:true};
   const savePlan=()=>fs.writeFile(path.join(ctx.privateDir,'reset-plan.json'),JSON.stringify({...plan,files:ctx.state.resetSafety.backups.map(b=>({file:b.file,bytes:b.bytes,sha256:b.sha256}))},null,2));
   await savePlan();
   ctx.log(noBackup?'KHÔNG SAO LƯU: dữ liệu nghiệp vụ cũ sẽ bị xóa để tạo bộ mới.':(ubuntu?'Sẽ sao lưu sau khi xác nhận: ':'Backup đã kiểm tra: ')+ctx.state.backupRelative);ctx.log('Phạm vi: '+plan.project+' / '+plan.databases.join(', ')+' / Redis DB 0. CSDL khác, schema, migration và volume được giữ.');
   if(args.includes('--prepare')){prepared=true;ctx.state.finalStatus=noBackup?'ĐÃ KIỂM TRA — CHỜ RESET KHÔNG BACKUP':'ĐÃ SAO LƯU — CHỜ XÁC NHẬN RESET';await save();ctx.log('Run chuẩn bị: '+ctx.runId);return;}
   let confirmation=argument(args,'--confirm');
   if(!confirmation){const input=readline.createInterface({input:process.stdin,output:process.stdout});try{confirmation=await input.question('Để xóa đúng dữ liệu nêu trên, gõ nguyên văn: '+plan.confirmation+'\n> ');}finally{input.close();}}
   ctx.resetConfirmation=confirmation?.trim();
   if(ubuntu){
    if(ctx.resetConfirmation!==plan.confirmation)throw Error('Confirmation does not match this Compose project and run');
    await reset.assertResetTarget(ctx);
    await stage('backup',()=>reset.backupCurrentData(ctx));await savePlan();
   }
   await stage('reset',()=>reset.resetData(ctx));
  }else if(!ctx.state.resetSafety.resetComplete)throw Error('Lượt reset dừng giữa chừng. Không tự reset lại; kiểm tra checkpoint riêng tư và các database đã xử lý.');
  if(!ctx.state.resetSafety.seedModeActive)await reset.enterSeedMode(ctx);ctx.seedMailBoundaryVerified=true;ctx.clearSessions();
  await stage('identities',()=>identity.seedIdentities(ctx));
  await stage('organizations',()=>identity.seedOrganizations(ctx));
  await stage('tournaments',()=>competition.prepareCompetitions(ctx,['TEST01','TEST02','TEST03','TEST04']));
  await stage('registrations',()=>registration.seedRegistrations(ctx,['TEST01','TEST02','TEST03','TEST04']));
  await stage('test04-history',()=>competition.advanceTest04(ctx));
  const finalMatchId=ctx.state.finalMatchId??ctx.state.finalMatch?.matchId;
  if(!finalMatchId)throw Error('No protected official final was verified');
  await fs.writeFile(path.join(__dirname,'protected-fixtures.json'),JSON.stringify({schemaVersion:2,namespace:ctx.manifest.namespace,runId:ctx.runId,generatedAt:new Date().toISOString(),purpose:'Manual official demo: final must remain untouched by automatic E2E.',allowedTournamentIds:[],deniedMatchIds:[finalMatchId],protectedMatches:[{matchId:finalMatchId,tournamentKey:'TEST04',tournamentId:ctx.state.tournaments.TEST04.id,reason:'User assigns the final referee, prepares squads and operates the final.'}]},null,2));
  const verify=require('./verify.cjs');await stage('invariants',()=>verify.verifyInitialData(ctx));await stage('mail-drain',()=>reset.drainSeedMail(ctx));success=true;
 }catch(error){ctx.state.error=error.message;ctx.state.errorHistory??=[];ctx.state.errorHistory.push({at:new Date().toISOString(),stage:ctx.state.activeStage,message:error.message});ctx.state.finalStatus='DỪNG — CHƯA HOÀN TẤT';ctx.log(error.message);process.exitCode=1;}
 finally{
  if(!prepared){
   if(!success&&ctx.state.resetSafety?.resetComplete&&ctx.state.resetSafety?.seedModeActive){try{await reset.abortSeedMail(ctx);}catch(error){ctx.state.error=(ctx.state.error||'')+'; mail cleanup: '+error.message;ctx.log('Mail cleanup chưa xác minh; vẫn thử khôi phục cấu hình và giữ writers dừng.');}}
   try{
   const restored=await reset.restoreRuntime(ctx,{success});if(success&&!restored.running){success=false;ctx.state.error=ctx.state.resetSafety.runtimeStartBlocked||'Runtime chưa khôi phục an toàn';process.exitCode=1;}
  }catch(error){success=false;process.exitCode=1;ctx.state.error=(ctx.state.error||'')+'; restore: '+error.message;ctx.log('Khôi phục bị chặn. Không tự khởi động worker; xem private state và báo cáo.');}}
  await save();
  if(prepared)await ctx.closePools();
 }
 if(success){try{
  await completeRuntime();
 }catch(error){ctx.state.error=error.message;ctx.state.finalStatus='DỮ LIỆU ĐÃ TẠO — KIỂM TRA CUỐI CÒN LỖI';process.exitCode=1;await save();}}
 await ctx.closePools();ctx.log('Run '+ctx.runId+': '+ctx.state.finalStatus);
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
