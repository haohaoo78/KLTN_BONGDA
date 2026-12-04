"use strict";
const path=require('node:path'),fs=require('node:fs/promises');
const {createContext}=require('../system-test-data/runtime.cjs');
async function main(){const root=path.resolve(__dirname,'../..'),c=await createContext(root,{runId:'20261203162011685',resume:true});try{
 const tid=c.state.tournaments.TEST02.id,p=`/tournaments/${tid}/referee-team`;
 const team=await c.api('btc','GET',p),config=await c.api('btc','GET',`${p}/configuration`),workspace=await c.api('btc','GET',`${p}/assignments`);
 const selected=[workspace.matches[0],...config.configuration.overrides.map(o=>workspace.matches.find(m=>m.matchId===o.matchId))];
 const clocks=[];for(const m of selected)clocks.push({matchId:m.matchId,demo:await c.api('referee01','GET',`/matches/${m.matchId}/demo-time`),clock:(await c.api('referee01','GET',`/matches/${m.matchId}/clock`)).clock});
 const results=[];for(const m of selected){const live=await c.api(null,'GET',`/matches/${m.matchId}/live-state`);results.push({matchId:m.matchId,match:live.match,result:live.result,stageScores:live.stageScores,events:live.events});}
 const result={tournamentId:tid,configuration:config,members:team.members.map(m=>({id:m.id,userId:m.userId,name:m.identity.fullName,profile:m.profile})),matches:selected,clocks,results};
 await fs.writeFile(path.join(root,'output/acceptance-20261204/C10-C12-TEST02-crew-context.json'),JSON.stringify(result,null,2));
 console.log(JSON.stringify({matches:results.map(x=>({matchId:x.matchId,status:x.match.status,score:x.stageScores?.total,result:x.result,events:x.events.map(e=>({id:e.id,type:e.eventType,description:e.description,createdBy:e.createdBy,createdAt:e.createdAt}))}))},null,2));
}finally{await c.closePools();}}
module.exports={main};
