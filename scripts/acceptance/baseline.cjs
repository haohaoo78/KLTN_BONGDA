"use strict";
// Read-only baseline for the user-authorized acceptance run. Does not persist
// changes to the seed checkpoint, create fixtures or write SQL business data.
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {createContext}=require('../system-test-data/runtime.cjs');
async function main(){
 const root=path.resolve(__dirname,'../..'),runId='20261203162011685';
 const c=await createContext(root,{runId,resume:true});
 try{
  const result={runId,observedAt:new Date().toISOString(),tournaments:[],scope:'Real Docker gateway API; read-only baseline, no acceptance business mutations yet'};
  for(const spec of c.manifest.tournaments){
   const id=c.state.tournaments[spec.key].id;
   const t=(await c.api('btc','GET',`/tournaments/${id}`)).tournament;
   assert(t&&t.id===id,'Official tournament identity');
   const registrations=await c.api('btc','GET',`/tournaments/${id}/registrations`);
   const fixtures=await c.api(null,'GET',`/tournaments/${id}/fixtures/public`);
   const workflow=await c.api('btc','GET',`/tournaments/${id}/workflow-state`);
   const registrationItems=registrations.registrations??registrations.items??[];
   result.tournaments.push({key:spec.key,id,name:t.name,status:t.status,format:spec.format,registrationCount:registrationItems.length,
    registrationStates:registrationItems.reduce((acc,row)=>(acc[row.status]=(acc[row.status]??0)+1,acc),{}),
    publishedStageCount:fixtures.stages?.length??null,workflow,regulationVersion:t.rules?.publishedVersion??null,
    registrationResponseKeys:Object.keys(registrations)});
  }
  result.finalMatchId=c.state.finalMatchId;result.finalMatch=await c.api(null,'GET',`/matches/${c.state.finalMatchId}/live-state`);
  const folder=path.join(root,'output/acceptance-20261204');await fs.mkdir(folder,{recursive:true});
  await fs.writeFile(path.join(folder,'baseline.json'),JSON.stringify(result,null,2));
  console.log(JSON.stringify({tournaments:result.tournaments.map(t=>({key:t.key,status:t.status,registrations:t.registrationCount,states:t.registrationStates,workflow:t.workflow})),finalMatchId:result.finalMatchId}));
 }finally{await c.closePools();}
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={main};
