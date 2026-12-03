const fs=require('node:fs'),assert=require('node:assert/strict'),file='scripts/system-test-data/reset.cjs';let source=fs.readFileSync(file,'utf8');
const begin=source.indexOf('async function backupCurrentData(ctx) {'),split=source.indexOf('  await startApplications(ctx);',begin),tryStart=source.indexOf('  try {\n    await docker(ctx, ["stop", "--time", "60", pg.Id, redis.Id]);',begin),tailStart=source.indexOf('  // From this point, the backup set is complete',tryStart),end=source.indexOf('async function backupAndReset(ctx)',tailStart);
assert(begin>0&&split>begin&&tryStart>split&&tailStart>tryStart&&end>tailStart);
const lead=source.slice(begin,split),backup=source.slice(tryStart,tailStart),resetBody=source.slice(tailStart,end);
const resetHeader=`function resetConfirmationPhrase(ctx){return \`RESET \${ctx.state.runtimeSnapshot.project} \${ctx.runId}\`;}

async function resetData(ctx) {
  requireSafety(ctx);
  invariant(ctx.state.resetSafety.backupComplete,'A verified backup must exist before reset');
  invariant(!ctx.state.resetSafety.resetStarted,'Reset already started for this run; never reset silently');
  invariant(ctx.resetConfirmation===resetConfirmationPhrase(ctx),'Explicit confirmation for this exact project and backup run is required');
  invariant(ctx.state.resetSafety.backups.length===DATABASES.length+3,'The backup set is incomplete');
  for(const backup of ctx.state.resetSafety.backups){
    invariant(backup.file===path.basename(backup.file),'Unsafe backup filename');
    const file=path.join(ctx.backupDir,backup.file);
    invariant(fs.existsSync(file)&&fs.statSync(file).size===backup.bytes,'A backup file is missing or changed');
    invariant(await hashFile(file)===backup.sha256,'A backup digest no longer matches');
  }
  await stopApplications(ctx);ctx.state.resetSafety.applicationsStopped=true;
  await closePools(ctx);await assertNoOtherWriters(ctx);await assertSchemaPreserved(ctx);
  ctx.state.resetSafety.confirmedAt=new Date().toISOString();
  const redis=snapshotService(ctx,'redis');
`;
const backupFooter=`  await startApplications(ctx);
  ctx.state.resetSafety.applicationsStopped=false;
  ctx.state.resetSafety.backupOnlyCompleted=true;
  await ctx.save();
  return {backupDir:ctx.backupDir,files:ctx.state.resetSafety.backups.length,project:ctx.state.runtimeSnapshot.project,databases:[...DATABASES]};
}

`;
source=source.slice(0,begin)+lead+backup+backupFooter+resetHeader+resetBody+source.slice(end);fs.writeFileSync(file,source);console.log('Separated cold backup and explicitly confirmed reset');
