"use strict";
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {createContext}=require('../system-test-data/runtime.cjs');
async function main(){
 const root=path.resolve(__dirname,'../..'),c=await createContext(root,{runId:'20261203162011685',resume:true});
 const report={startedAt:new Date().toISOString(),checks:[]},file=path.join(root,'output/acceptance-20261204/D03-D07-squad-api.json');
 const save=()=>fs.writeFile(file,JSON.stringify(report,null,2));
 async function check(id,label,fn){const row={id,label,status:'RUNNING'};report.checks.push(row);await save();try{row.evidence=await fn();row.status='PASS';}catch(e){row.status='FAIL';row.error={status:e.status,code:e.body?.error?.code,message:e.message};throw e;}finally{row.finishedAt=new Date().toISOString();await save();}console.log('PASS '+id+' '+label);}
 async function reject(fn,expected,issue){try{await fn();assert.fail('An invalid squad was accepted');}catch(e){assert.equal(e.body?.error?.code,expected,e.message);const issues=e.body?.error?.details?.issues??e.body?.error?.issues??e.body?.details?.issues??[];if(issue)assert(issues.some(x=>x.code===issue),'Missing validation issue '+issue+': '+JSON.stringify(e.body));return {httpStatus:e.status,code:expected,issueCodes:issues.map(x=>x.code)};}}
 try{
  assert.equal(c.state.finalStatus,'HOÀN TẤT BỘ KIỂM THỬ CHÍNH THỨC','Complete recovery before business tests');
  const matchId=c.state.finalMatchId,homeId=c.state.teams.T01.id;
  const read=(key,teamId)=>c.api(key,'GET',`/matches/${matchId}/squads/${teamId}`);
  let home=await read('t01.captain',homeId);
  await check('D03','saved draft remains private and survives a fresh API read',async()=>{
   assert.equal(home.squad.status,'DRAFT');assert(home.squad.revision>=1,'UI must have saved a real draft');assert.equal(home.squad.entries.length,2);
   const state=await c.api(null,'GET',`/matches/${matchId}/live-state`);assert.equal(state.lineups.filter(p=>p.teamId===homeId).length,0,'No internal draft in guest lineup');
   return {revision:home.squad.revision,savedPlayers:home.squad.entries.length,publicPlayers:0};
  });
  const players=home.roster.players,values=home.rules.rules.values;
  const eligible=players.filter(p=>p.eligible).sort((a,b)=>a.jerseyNumber-b.jerseyNumber),keeper=eligible.find(p=>p.jerseyNumber===2&&p.position==='GK')??eligible.find(p=>p.position==='GK');assert(keeper);
  const starting=new Set([keeper.id,...eligible.filter(p=>p.id!==keeper.id&&p.position!=='GK').slice(0,values.startingPlayers-1).map(p=>p.id)]);
  const entries=eligible.map(p=>({playerId:p.id,jerseyNumber:p.jerseyNumber,position:p.position,isStarting:starting.has(p.id)}));
  const submit=rows=>c.api('t01.captain','PUT',`/matches/${matchId}/squads/${homeId}`,{entries:rows,expectedRevision:home.squad.revision,submit:true});
  const clone=()=>structuredClone(entries),benchIndex=entries.findIndex(p=>!p.isStarting);
  await check('D06','backend rejects a suspended player even with an otherwise valid squad',async()=>{const bad=players.find(p=>!p.eligible);assert(bad);return reject(()=>submit([...entries,{playerId:bad.id,jerseyNumber:bad.jerseyNumber,position:bad.position,isStarting:false}]),'SQUAD_INVALID','SQUAD_PLAYER_INELIGIBLE');});
  await check('D04.1','duplicate starter/bench shirts rejected by backend',async()=>{const rows=clone();rows[benchIndex].jerseyNumber=rows.find(p=>p.isStarting).jerseyNumber;return reject(()=>submit(rows),'SQUAD_INVALID','SQUAD_DUPLICATE_SHIRT');});
  await check('D04.2','blank shirt rejected on submit',async()=>{const rows=clone();rows[0].jerseyNumber=null;return reject(()=>submit(rows),'SQUAD_INVALID','SQUAD_SHIRT_REQUIRED');});
  await check('D04.3','shirt outside the regulation rejected',async()=>{const rows=clone();rows[0].jerseyNumber=100;return reject(()=>submit(rows),'SQUAD_INVALID','SQUAD_SHIRT_INVALID');});
  await check('D05.1','missing starting goalkeeper rejected',async()=>{const rows=clone();rows.find(p=>p.playerId===keeper.id).position='DEF';return reject(()=>submit(rows),'SQUAD_INVALID','SQUAD_GOALKEEPER_REQUIRED');});
  await check('D05.2','too few starting players rejected using actual minimum',async()=>reject(()=>submit(entries.map(p=>({...p,isStarting:p.playerId===keeper.id}))),'SQUAD_INVALID','SQUAD_TOO_FEW_PLAYERS'));
  await check('D05.3','too many starting players rejected using actual maximum',async()=>{const rows=clone();rows[benchIndex].isStarting=true;return reject(()=>submit(rows),'SQUAD_INVALID','SQUAD_STARTER_LIMIT');});
  await check('D18','stale revision cannot overwrite a newer valid draft',async()=>{
   const previous=home.squad.revision;await c.api('t01.captain','PUT',`/matches/${matchId}/squads/${homeId}`,{entries,expectedRevision:previous,submit:false});
   const denied=await reject(()=>c.api('t01.captain','PUT',`/matches/${matchId}/squads/${homeId}`,{entries,expectedRevision:previous,submit:false}),'SQUAD_VERSION_CONFLICT');
   home=await read('t01.captain',homeId);assert.equal(home.squad.revision,previous+1);return {...denied,currentRevision:home.squad.revision};
  });
  for(const key of ['T01','T05'])await check('D07.'+key,'submit valid lineup through the actual captain API',async()=>{
   const teamId=c.state.teams[key].id,actor=key.toLowerCase()+'.captain',view=await read(actor,teamId);
   const pool=view.roster.players.filter(p=>p.eligible).sort((a,b)=>a.jerseyNumber-b.jerseyNumber),v=view.rules.rules.values;
   const gk=pool.find(p=>p.jerseyNumber===2&&p.position==='GK')??pool.find(p=>p.position==='GK');assert(gk);
   const ids=new Set([gk.id,...pool.filter(p=>p.position!=='GK').slice(0,v.startingPlayers-1).map(p=>p.id)]);
   const rows=pool.map(p=>({playerId:p.id,jerseyNumber:p.jerseyNumber,position:p.position,isStarting:ids.has(p.id)}));
   await c.api(actor,'PUT',`/matches/${matchId}/squads/${teamId}`,{entries:rows,expectedRevision:view.squad.revision,submit:true});
   const saved=await read(actor,teamId);assert.equal(saved.squad.status,'SUBMITTED');assert.equal(saved.squad.valid,true);assert.equal(saved.squad.entries.length,pool.length);
   return {teamId,revision:saved.squad.revision,players:pool.length,starters:saved.squad.entries.filter(p=>p.isStarting).length,reserves:saved.squad.entries.filter(p=>!p.isStarting).length,startingGoalkeeper:gk.id};
  });
  report.finishedAt=new Date().toISOString();report.passed=true;await save();
 }catch(e){report.passed=false;await save();throw e;}finally{await c.closePools();}
}
module.exports={main};
