"use strict";
const fs=require('node:fs/promises'),path=require('node:path');
const {createContext}=require('../system-test-data/runtime.cjs');
async function main(){const root=path.resolve(__dirname,'../..'),c=await createContext(root,{runId:'20261203162011685',resume:true});try{
 const matchId=c.state.finalMatchId,result={observedAt:new Date().toISOString(),matchId,teams:[]};
 for(const key of ['T01','T05']){
  const team=c.state.teams[key],actor=key.toLowerCase()+'.captain',w=await c.api(actor,'GET',`/matches/${matchId}/squads/${team.id}`);
  result.teams.push({key,teamId:team.id,actor,revision:w.squad.revision,status:w.squad.status,entries:w.squad.entries,valid:w.squad.valid,issues:w.squad.issues,
   rosterKeys:Object.keys(w.roster),playerKeys:Object.keys(w.roster.players[0]??{}),players:w.roster.players.map(p=>({id:p.id,name:p.fullName??p.name,jerseyNumber:p.jerseyNumber,jerseyNumberSnapshot:p.jerseyNumberSnapshot,position:p.position,eligible:p.eligible,reasons:p.reasons??p.issues??p.ineligibilityReasons})),rules:w.rules,demoTime:w.demoTime});
 }
 await fs.writeFile(path.join(root,'output/acceptance-20261204/D06-initial-workspaces.json'),JSON.stringify(result,null,2));
 console.log(JSON.stringify({matchId,teams:result.teams.map(t=>({key:t.key,teamId:t.teamId,status:t.status,players:t.players.length,eligible:t.players.filter(p=>p.eligible).length,ineligible:t.players.filter(p=>!p.eligible),playerKeys:t.playerKeys,rules:t.rules.rules.values}))}));
}finally{await c.closePools();}}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={main};
