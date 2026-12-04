"use strict";
// Bounded acceptance case on the existing TEST02 disciplinary complaint.
// Submission, appeal acceptance and sanction decision are demonstrated in the UI.
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {createContext}=require('../system-test-data/runtime.cjs');
async function main(){
 const root=path.resolve(__dirname,'../..'),c=await createContext(root,{runId:'20261203162011685',resume:true});
 const file=path.join(root,'output/acceptance-20261204/F-accepted-appeal.json');
 let result;try{result=JSON.parse(await fs.readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;result={startedAt:new Date().toISOString()};}
 try{
  const tid=c.state.tournaments.TEST02.id,teamId=c.state.teams.T06.id,matchId='8f52bac7-02e9-4959-bd32-1230bf3d2f74',playerId='2476dded-3846-4d06-9d23-2be0b3a06343',nextMatchId='afede34a-b828-4ecd-98a7-f0444fd33465';
  const complaints=(await c.api('btc','GET',`/tournaments/${tid}/complaints`)).complaints;
  let complaint=complaints.find(x=>x.matchId===matchId&&x.complaintType==='DISCIPLINE'&&x.description.startsWith('Kiểm thử nhánh chấp thuận kháng nghị:'));
  assert(complaint,'Submit the scoped disciplinary complaint through the UI first');result.complaintId=complaint.id;
  // Next fixture has no published crew: captain correctly receives 409 there.
  // BTC may inspect eligibility without publishing a new assignment for this case.
  const roster=async()=> (await c.api('btc','GET',`/matches/${nextMatchId}/squads/${teamId}`)).roster.players.find(x=>x.id===playerId);
  if(process.argv.includes('--initial-decision')){
   if(!result.before){result.before={player:await roster(),suspensions:(await c.api('btc','GET',`/tournaments/${tid}/suspensions`)).suspensions.filter(s=>s.playerId===playerId)};assert.equal(result.before.player.eligible,false);await fs.writeFile(file,JSON.stringify(result,null,2));}
   if(complaint.status==='PENDING')complaint=(await c.api('btc','PUT',`/complaints/${complaint.id}/review`,{expectedVersion:complaint.version,status:'REJECTED',decision:'Kiểm thử quyết định ban đầu: giữ án để đội thực hiện quyền kháng nghị.',decisionReason:'Ca nghiệm thu nhánh kháng nghị được chấp thuận; lần xét đầu giữ hiệu lực án gốc, chưa áp dụng thay đổi nào.',effect:{type:'NONE'}})).complaint;
   assert.equal(complaint.status,'REJECTED');
  }
  const appeal=(await c.api('t06.captain','GET',`/complaints/${complaint.id}/appeals`)).appeal;
  result.complaint=complaint;result.appeal=appeal;result.afterPlayer=await roster();
  if(process.argv.includes('--assert-final')){
   assert.equal(appeal?.status,'APPROVED');assert.equal(complaint.status,'APPROVED');assert.equal(appeal.finalDecision.effect.type,'LIFT_SUSPENSION');assert.equal(appeal.originalDecision.status,'REJECTED');assert.equal(result.afterPlayer.eligible,true);
   result.afterSuspensions=(await c.api('btc','GET',`/tournaments/${tid}/suspensions`)).suspensions.filter(s=>s.playerId===playerId);
   const source=result.before.suspensions.find(s=>s.isActive);assert(source);assert.equal(result.afterSuspensions.find(s=>s.id===source.id)?.isActive,false);
   const live=await c.api(null,'GET',`/matches/${matchId}/live-state`);assert.equal(live.result.homeScore,1);assert.equal(live.result.awayScore,2);assert(live.events.some(e=>e.playerId===playerId&&e.eventType==='RED_CARD'));result.preservedResult=live.result;result.redEventPreserved=true;result.passed=true;
  }
  result.observedAt=new Date().toISOString();await fs.writeFile(file,JSON.stringify(result,null,2));console.log(JSON.stringify({complaintId:complaint.id,complaintStatus:complaint.status,appealId:appeal?.id,appealStatus:appeal?.status,finalDecision:appeal?.finalDecision,playerEligible:result.afterPlayer.eligible,passed:result.passed??false},null,2));
 }finally{await c.closePools();}
}
module.exports={main};
