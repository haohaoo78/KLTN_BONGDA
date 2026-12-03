module.exports=async function({assert,randomUUID,check,request,ok,login,mp,np,btc,outsider,player,fixture,dir}){
 const fs=require('node:fs'),ref=await login('referee03@sanco.test'),wrong=await login('referee01@sanco.test'),readOnly=await login('referee06@sanco.test');
 let incident;const state={...fixture,refereeEmail:'referee03@sanco.test'};
 await check('REF-01','Assigned referee records an incident; outsiders and players cannot read or report',async()=>{
  const context=await ok(ref,`/matches/${fixture.matchId}/referee-context`);assert(context.assignment.capabilities.includes('RECORD_EVENT'));
  const participant=context.lineups[0];assert(participant);const path=`/matches/${fixture.matchId}/administrative-cases`,body={kind:'SECURITY',teamId:participant.teamId,playerId:participant.playerId,occurredAt:context.clock.serverNow,proposedAction:'Referee requests BTC to review the attached incident statement',description:'Isolated referee incident '+randomUUID(),evidence:'Original referee statement'};
  for(const actor of [wrong,player]){assert.equal((await request(actor,path)).status,403);assert.equal((await request(actor,path,'POST',body)).status,403);}
  assert.equal((await request(readOnly,path,'POST',body)).status,403);
  assert.equal((await request(ref,path,'POST',{...body,playerId:randomUUID()})).status,400);assert.equal((await request(ref,path,'POST',{...body,occurredAt:'invalid'})).status,400);
  assert.equal((await request(outsider,path)).status,404);
  incident=(await ok(ref,path,'POST',body,201)).case;state.incidentId=incident.id;
  const retry=(await ok(ref,path,'POST',body,201)).case;assert.equal(retry.id,incident.id);const evidence=JSON.parse(incident.evidence);assert.equal(evidence.playerId,participant.playerId);assert.equal(evidence.teamId,participant.teamId);const managed=await ok(btc,`/tournaments/${fixture.tournamentId}/operations/manage`),queued=managed.dossiers.queue.find(q=>q.id===incident.id);assert.equal(queued.teamId,participant.teamId);assert.equal(queued.playerId,participant.playerId);return{caseId:incident.id,position:context.assignment.position,playerId:participant.playerId,occurredAt:evidence.occurredAt};
 });
 if(!incident)throw Error('Referee incident creation failed');
 async function ask(reason){const detail=await ok(btc,`/matches/${fixture.matchId}/administration`);return ok(btc,`/matches/${fixture.matchId}/administrative-cases/${incident.id}/decisions`,'POST',{requestId:randomUUID(),expectedVersion:incident.version,expectedMatchRevision:detail.administration.revision,expectedClockVersion:detail.administration.clockVersion,action:'REQUEST_EVIDENCE',basis:'Documented security procedure and match incident policy',reason});}
 await check('REF-02','BTC requests evidence; only the assigned competent referee can respond',async()=>{
  await ask('Please supplement the timeline and identify the evidence source');
  incident=(await ok(ref,`/matches/${fixture.matchId}/administrative-cases`)).cases.find(c=>c.id===incident.id);assert(incident.awaitingSupplement);
  const path=`/matches/${fixture.matchId}/administrative-cases/${incident.id}/supplements`,body={expectedVersion:incident.version,description:'Additional referee timeline and verified evidence',evidence:'Supplement reference 1'};
  assert.equal((await request(wrong,path,'POST',body)).status,403);assert.equal((await request(player,path,'POST',body)).status,403);assert.equal((await request(btc,path,'POST',body)).status,403);
  assert.equal((await request(ref,path,'POST',{...body,expectedVersion:999})).status,409);
  const concurrent=await Promise.all([ok(ref,path,'POST',body),ok(ref,path,'POST',body)]);assert.equal(concurrent[0].supplement.id,concurrent[1].supplement.id);
  const detail=await ok(btc,`/matches/${fixture.matchId}/administration`);assert.equal(detail.administration.supplements.filter(s=>s.case_id===incident.id).length,1);
  incident=(await ok(ref,`/matches/${fixture.matchId}/administrative-cases`)).cases.find(c=>c.id===incident.id);assert.equal(incident.awaitingSupplement,false);assert.equal(JSON.parse(incident.evidence).note,'Original referee statement');assert.equal(incident.supplements.length,1);
  await assert.rejects(mp.query('DELETE FROM match_case_supplements WHERE case_id=$1',[incident.id]),/immutable|append-only/i);return{caseId:incident.id,version:incident.version};
 });
 await check('REF-03','A second evidence request retains the first response and appears in the BTC history',async()=>{
  await ask('Clarify the second security detail before BTC decides the case');
  incident=(await ok(ref,`/matches/${fixture.matchId}/administrative-cases`)).cases.find(c=>c.id===incident.id);assert(incident.awaitingSupplement);
  state.version=incident.version;
  const managed=await ok(btc,`/tournaments/${fixture.tournamentId}/operations/manage`);assert(managed.dossiers.history.some(h=>h.kind==='ADMINISTRATIVE'&&h.description==='Additional referee timeline and verified evidence'));
  return{caseId:incident.id,awaitingSupplement:incident.awaitingSupplement,retainedSupplements:incident.supplements.length};
 });
 await check('REF-04','Real Notification service delivers report, evidence request and supplement without duplicate',async()=>{
  const delivery=require('../services/match-service/dist/services/matchCaseWorkflow');await delivery.processCaseWorkflowDelivery(100);await delivery.processCaseWorkflowDelivery(100);
  const pending=(await mp.query('SELECT * FROM match_case_workflow_outbox WHERE case_id=$1 AND completed_at IS NULL',[incident.id])).rows;assert.equal(pending.length,0,JSON.stringify(pending));
  const delivered=(await np.query("SELECT user_id,idempotency_key FROM notifications WHERE data->>'caseId'=$1",[incident.id])).rows;
  assert(delivered.length>=16);assert.equal(new Set(delivered.map(n=>n.idempotency_key)).size,delivered.length);
  const own=await ok(ref,'/notifications?limit=100&offset=0');assert(own.notifications.some(n=>n.data?.caseId===incident.id));return{caseId:incident.id,deliveries:delivered.length,recipients:new Set(delivered.map(n=>n.user_id)).size};
 });
 fs.writeFileSync(dir+'/incident-fixture.json',JSON.stringify(state,null,2));
};
