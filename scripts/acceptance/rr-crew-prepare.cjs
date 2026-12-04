"use strict";
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const {createContext}=require('../system-test-data/runtime.cjs');
async function main(){const root=path.resolve(__dirname,'../..'),c=await createContext(root,{runId:'20261203162011685',resume:true}),report={startedAt:new Date().toISOString(),matches:[]};
 const save=()=>fs.writeFile(path.join(root,'output/acceptance-20261204/C10-C12-crew-preparation.json'),JSON.stringify(report,null,2));
 try{const tid=c.state.tournaments.TEST02.id,p=`/tournaments/${tid}/referee-team`,w=await c.api('btc','GET',`${p}/assignments`),ids=['69ef29b4-f0ce-43df-92f8-88d81228b5f8','8f52bac7-02e9-4959-bd32-1230bf3d2f74','6bc4d563-1fef-467f-8186-518f8b7c0445'];
 for(const id of ids){const match=w.matches.find(m=>m.matchId===id);assert.equal(match.status,'PUBLISHED');let clock=(await c.api('referee01','GET',`/matches/${id}/clock`)).clock;assert.equal(clock.phase,'NOT_STARTED','Only prepare untouched crew cases');
  const result={matchId:id,crewSize:match.positions.length,teams:[],status:'RUNNING'};report.matches.push(result);await save();
  for(const teamId of [match.fixture.homeTeamId,match.fixture.awayTeamId]){const key=Object.keys(c.state.teams).find(k=>c.state.teams[k].id===teamId);assert(key);const actor=key.toLowerCase()+'.captain',endpoint=`/matches/${id}/squads/${teamId}`;let view=await c.api(actor,'GET',endpoint);
   if(!view.squad.submittedAt){const rules=view.rules.rules.values,pool=view.roster.players.filter(p=>p.eligible).sort((a,b)=>a.jerseyNumber-b.jerseyNumber),gk=pool.find(p=>p.position==='GK'&&p.jerseyNumber===2)??pool.find(p=>p.position==='GK');assert(gk);const starters=new Set([gk.id,...pool.filter(p=>p.position!=='GK').slice(0,rules.startingPlayers-1).map(p=>p.id)]),limit=rules.startingPlayers+rules.maxSubstitutes;
    const selected=[...pool.filter(p=>starters.has(p.id)),...pool.filter(p=>!starters.has(p.id))].slice(0,limit);const entries=selected.map(p=>({playerId:p.id,jerseyNumber:p.jerseyNumber,position:p.position,isStarting:starters.has(p.id)}));
    await c.api(actor,'PUT',endpoint,{entries,expectedRevision:view.squad.revision,submit:true});
   }
   result.teams.push({teamId,key});console.log('Submitted '+id+' '+key);
  }
  const d=await c.api('referee01','GET',`/matches/${id}/demo-time`);clock=(await c.api('referee01','GET',`/matches/${id}/clock`)).clock;if(d.activeAction!=='PREMATCH')await c.api('referee01','POST',`/matches/${id}/demo-time`,{action:'PREMATCH',expectedRevision:d.revision,expectedClockVersion:clock.version});
  for(const t of result.teams){const endpoint=`/matches/${id}/squads/${t.teamId}`;let view=await c.api('referee01','GET',endpoint);for(const e of view.squad.entries){if(view.squad.fieldChecks.some(f=>f.playerId===e.playerId&&f.status==='PRESENT_VALID'))continue;await c.api('referee01','PUT',`${endpoint}/players/${e.playerId}/field-check`,{status:'PRESENT_VALID'});}
   view=await c.api('referee01','GET',endpoint);if(!view.squad.reviewedAt)await c.api('referee01','POST',endpoint+'/review',{expectedRevision:view.squad.revision,action:'APPROVE',note:'Nghiệm thu tổ nhiều trọng tài: đối chiếu từng cầu thủ từ roster thật.'});
   view=await c.api('referee01','GET',endpoint);assert(view.squad.valid);assert(view.squad.reviewedAt);t.entries=view.squad.entries.length;t.checked=view.squad.fieldChecks.length;assert.equal(t.entries,t.checked);await save();console.log('Verified '+id+' '+t.key+' '+t.checked+' players');
  }
  const ready=await c.api('referee01','GET',`/matches/${id}/referee-context`);assert.equal(ready.match.status,'LINEUP_CONFIRMED');assert.equal(ready.clock.phase,'NOT_STARTED');assert(ready.preparation.ready);result.status='PASS';await save();console.log('PASS ready crew '+result.crewSize+'; no automatic start');
 }
 report.passed=true;await save();
 }catch(e){report.passed=false;report.error={message:e.message,code:e.body?.error?.code};await save();throw e;}finally{await c.closePools();}}
module.exports={main};
