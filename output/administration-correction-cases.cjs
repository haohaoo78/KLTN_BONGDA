module.exports=async function({assert,check,request,ok,login,dbRead,mp,dp,fixture,dir}){
 const fs=require('node:fs'),matchId='048260a7-a6ef-4342-9618-401d462241f1';
 const match=(await mp.query('SELECT * FROM matches WHERE id=$1',[matchId])).rows[0],tournamentId=match.tournament_id;
 const inventory=require('./administration-audit/inventory.json'),owner=inventory.tournaments.find(t=>t.id===tournamentId).created_by,managerEmail=inventory.managers.find(u=>u.id===owner).email;
 const sp=require('../services/match-service/dist/scheduling/lib/db').getPool();
 const final=(await sp.query('SELECT a.referee_id FROM schedule_referee_assignments a JOIN schedules s ON s.id=a.schedule_id WHERE s.match_id=$1 AND a.is_active AND a.is_final_authority',[matchId])).rows[0];
 assert(final,'Published final authority required');const refereeEmail=(await dbRead('sfl_user','SELECT email FROM users WHERE id=$1',[final.referee_id]))[0].email;
 let ref;try{ref=await login(refereeEmail);}catch{ref=null;}const btc=await login(managerEmail),wrong=await login(fixture.managerEmail);
 const source=(await mp.query('SELECT * FROM match_events WHERE match_id=$1 AND voided_at IS NULL ORDER BY event_sequence',[matchId])).rows,players=(await mp.query('SELECT * FROM lineups WHERE match_id=$1',[matchId])).rows;
 const goal=source.find(e=>e.event_type==='GOAL'),red=source.find(e=>e.event_type==='RED_CARD'),sub=source.find(e=>e.event_type==='SUBSTITUTION_OUT');assert(goal&&red&&sub);
 const unused=(team,starting)=>players.find(p=>p.team_id===team&&p.is_starting===starting&&!source.some(e=>e.player_id===p.player_id||e.related_player_id===p.player_id));
 const scorer=unused(goal.team_id,true),carded=unused(red.team_id,true),incoming=unused(sub.team_id,false);assert(scorer&&carded&&incoming);
 const result=(await mp.query('SELECT * FROM match_results WHERE match_id=$1',[matchId])).rows[0],report=(await mp.query('SELECT * FROM match_reports WHERE match_id=$1',[matchId])).rows[0];
 const body={homeScore:result.home_score,awayScore:result.away_score,reason:'Isolated QA: documented correction of player identity, card type, substitution and match shirt',
  eventChanges:[{eventId:goal.id,expectedRevision:goal.revision,teamId:goal.team_id,playerId:scorer.player_id,eventType:'GOAL'},
   {eventId:red.id,expectedRevision:red.revision,teamId:red.team_id,playerId:carded.player_id,eventType:'YELLOW_CARD',description:'Corrected card type and recipient after authorized evidence review'},
   {eventId:sub.id,expectedRevision:sub.revision,teamId:sub.team_id,playerId:sub.player_id,eventType:'SUBSTITUTION_OUT',relatedPlayerId:incoming.player_id}],
  lineupChanges:[{lineupId:scorer.id,jerseyNumber:90,position:scorer.position}],reportChanges:{weather:'QA - corrected weather description',attendance:123,notes:'QA - corrected report notes supported by the documented request'}};
 let submitted;
 await check('COR-01','Professional correction is proposed by current final referee; source stays unchanged before approval',async()=>{
  assert.equal((await request(wrong,`/matches/${matchId}/result-correction-requests`,'POST',body)).status,403);
  if(ref){assert.equal((await request(ref,`/matches/${matchId}/result-correction-requests`,'POST',{...body,eventChanges:[{...body.eventChanges[0],expectedRevision:999}]})).status,409);submitted=(await ok(ref,`/matches/${matchId}/result-correction-requests`,'POST',body,201)).request;}
  else{const pending=(await mp.query("SELECT id FROM match_result_correction_requests WHERE match_id=$1 AND status='PENDING'",[matchId])).rows[0];if(pending)submitted=await require('../services/match-service/dist/repositories/matchRepository').findResultCorrectionRequest(pending.id);else{const service=require('../services/match-service/dist/services/matchService');await assert.rejects(service.requestMatchResultCorrection(matchId,{...body,eventChanges:[{...body.eventChanges[0],expectedRevision:999}]},body.reason,final.referee_id),e=>e.code==='EVENT_VERSION_CONFLICT');submitted=await service.requestMatchResultCorrection(matchId,body,body.reason,final.referee_id);}}
  assert.equal(submitted.originalResult.events.length,3);assert.equal(submitted.originalResult.lineups.length,1);
  assert.deepEqual((await mp.query('SELECT * FROM match_events WHERE match_id=$1 AND voided_at IS NULL ORDER BY event_sequence',[matchId])).rows,source);
  await assert.rejects(mp.query("UPDATE match_result_correction_requests SET proposed_result='{}'::jsonb WHERE id=$1",[submitted.id]),/immutable/i);
  return{requestId:submitted.id,matchId,tournamentId,managerEmail,refereeEmail,submissionLevel:ref?'real session/API':'service/PostgreSQL: current final referee has no known demo login; no password/role reset'};
 });
 if(!submitted)throw Error('Correction submission failed');
 await check('COR-02','Only owning BTC can approve; ordinary event endpoint cannot bypass official lock',async()=>{
  assert.equal((await request(wrong,`/result-correction-requests/${submitted.id}/review`,'PUT',{decision:'APPROVED',reviewReason:'Wrong tournament organizer'})).status,404);
  const input={...body.eventChanges[0],matchId,phase:goal.phase,periodElapsedSeconds:goal.period_elapsed_seconds,supersedesId:goal.id,expectedRevision:goal.revision,correctionReason:'Ordinary edit must remain locked'};
  if(ref){const mutation=await request(ref,`/match-events/${goal.id}`,'PUT',input);assert.equal(mutation.status,409);return{ordinaryEdit:mutation.body.error.code};}
  await assert.rejects(require('../services/match-service/dist/repositories/matchEventMutationRepository').writeMatchEvent(input,final.referee_id),e=>e.code==='MATCH_EVENT_LOCKED');return{ordinaryEdit:'repository guard MATCH_EVENT_LOCKED; no authenticated account reset'};
 });
 await check('COR-03','Approval atomically replaces scorer/card/substitution pair and match jersey while preserving report/source history',async()=>{
  assert.equal((await request(btc,`/result-correction-requests/${submitted.id}/review`,'PUT',{decision:'APPROVED'})).status,400);
  const applied=(await ok(btc,`/result-correction-requests/${submitted.id}/review`,'PUT',{decision:'APPROVED',reviewReason:'BTC verified original and proposed records against the match evidence'})).request;assert.equal(applied.status,'APPROVED');
  const events=(await mp.query('SELECT * FROM match_events WHERE match_id=$1 AND voided_at IS NULL ORDER BY event_sequence',[matchId])).rows;
  assert(events.some(e=>e.supersedes_event_id===goal.id&&e.player_id===scorer.player_id));assert(events.some(e=>e.supersedes_event_id===red.id&&e.player_id===carded.player_id&&e.event_type==='YELLOW_CARD'));
  const out=events.find(e=>e.supersedes_event_id===sub.id);assert(out);assert.equal(out.related_player_id,incoming.player_id);assert.equal(events.filter(e=>e.substitution_id===out.substitution_id).length,2);
  assert.equal((await mp.query('SELECT jersey_number FROM lineups WHERE id=$1',[scorer.id])).rows[0].jersey_number,90);
  const correctedReport=(await mp.query('SELECT * FROM match_reports WHERE match_id=$1',[matchId])).rows[0];assert.equal(correctedReport.version,report.version+1);assert.deepEqual(correctedReport.submission_snapshots.slice(0,report.submission_snapshots.length),report.submission_snapshots);assert.equal(correctedReport.weather,body.reportChanges.weather);assert.equal(correctedReport.attendance,123);assert.equal(correctedReport.notes,body.reportChanges.notes);const snapshot=correctedReport.submission_snapshots.at(-1);assert(snapshot.events.some(e=>e.playerId===scorer.player_id&&e.eventType==='GOAL'));assert.equal(snapshot.context.correction.requestId,submitted.id);
  const current=(await mp.query('SELECT * FROM match_results WHERE match_id=$1',[matchId])).rows[0];assert.equal(current.home_score,result.home_score);assert.equal(current.away_score,result.away_score);assert.equal(current.status,'APPROVED');assert.equal(current.id,result.id);
  const audit=(await mp.query('SELECT * FROM match_event_history WHERE match_id=$1 AND action=\'VOIDED\'',[matchId])).rows;assert(audit.length>=4);
  await assert.rejects(mp.query("UPDATE match_result_correction_requests SET review_reason='overwrite' WHERE id=$1",[submitted.id]),/immutable/i);
  assert.equal((await request(btc,`/result-correction-requests/${submitted.id}/review`,'PUT',{decision:'APPROVED',reviewReason:'Retry must not replace events twice'})).status,409);
  return{requestId:submitted.id,replacedEventIds:[goal.id,red.id,sub.id],activeEventCount:events.length,matchJersey:90};
 });
 await check('COR-04','Card correction is delivered through the existing durable discipline projection',async()=>{
  const worker=require('../services/match-service/dist/discipline/services/matchEventDisciplineOutbox');await worker.processMatchEventDisciplineOutbox(200);
  const pending=(await mp.query("SELECT id,last_error FROM match_event_discipline_outbox WHERE processed_at IS NULL AND (payload->>'matchId'=$1::text OR event_id IN(SELECT id FROM match_events WHERE match_id=$1::uuid))",[matchId])).rows;assert.equal(pending.length,0,JSON.stringify(pending));
  assert((await dp.query('SELECT voided_at FROM cards WHERE source_event_id=$1',[red.id])).rows[0]?.voided_at);
  const successor=(await mp.query('SELECT id FROM match_events WHERE supersedes_event_id=$1 AND voided_at IS NULL',[red.id])).rows[0];const card=(await dp.query('SELECT * FROM cards WHERE source_event_id=$1',[successor.id])).rows[0];assert(card);assert.equal(card.player_id,carded.player_id);assert.equal(card.card_type,'YELLOW');return{oldEvent:red.id,newEvent:successor.id,newCard:card.id};
 });
 await check('COR-05','Real final-referee session proposes a match-jersey correction; owning BTC approves through the same existing API',async()=>{
  const referee=await login('referee03@sanco.test'),organizer=await login(fixture.managerEmail),id=fixture.matchId;
  const entry=(await mp.query('SELECT * FROM lineups WHERE match_id=$1 ORDER BY jersey_number LIMIT 1',[id])).rows[0],r=(await mp.query('SELECT * FROM match_results WHERE match_id=$1',[id])).rows[0];
  const proposal={homeScore:r.home_score,awayScore:r.away_score,homeExtraTimeScore:r.home_extra_time_score??undefined,awayExtraTimeScore:r.away_extra_time_score??undefined,homePenaltyScore:r.home_penalty_score??undefined,awayPenaltyScore:r.away_penalty_score??undefined,reason:'API QA: documented match-shirt correction reviewed by current final authority',lineupChanges:[{lineupId:entry.id,jerseyNumber:91,position:entry.position}]};
  const pending=(await ok(referee,`/matches/${id}/result-correction-requests`,'POST',proposal,201)).request;
  assert.equal((await mp.query('SELECT jersey_number FROM lineups WHERE id=$1',[entry.id])).rows[0].jersey_number,entry.jersey_number);
  await ok(organizer,`/result-correction-requests/${pending.id}/review`,'PUT',{decision:'APPROVED',reviewReason:'BTC verified the match-specific shirt evidence without altering the tournament roster'});
  assert.equal((await mp.query('SELECT jersey_number FROM lineups WHERE id=$1',[entry.id])).rows[0].jersey_number,91);return{requestId:pending.id,matchId:id,referee:'referee03@sanco.test',organizer:fixture.managerEmail};
 });
 await check('COR-06','Invalid jersey proposal rolls back the approval and retains a reviewable rejected request',async()=>{
  const sourceRow=(await mp.query('SELECT * FROM lineups WHERE id=$1',[scorer.id])).rows[0],other=(await mp.query('SELECT jersey_number FROM lineups WHERE match_id=$1 AND team_id=$2 AND id<>$3 LIMIT 1',[matchId,scorer.team_id,scorer.id])).rows[0];
  const service=require('../services/match-service/dist/services/matchService'),proposal={homeScore:result.home_score,awayScore:result.away_score,lineupChanges:[{lineupId:scorer.id,jerseyNumber:other.jersey_number,position:sourceRow.position}]};
  const pending=await service.requestMatchResultCorrection(matchId,proposal,'QA: test duplicate shirt validation and transaction rollback',final.referee_id);
  const response=await request(btc,`/result-correction-requests/${pending.id}/review`,'PUT',{decision:'APPROVED',reviewReason:'QA approval must be rejected because the proposed match shirt conflicts'});assert.equal(response.status,409);assert.equal(response.body.error.code,'LINEUP_JERSEY_CONFLICT');
  assert.equal((await mp.query('SELECT jersey_number FROM lineups WHERE id=$1',[scorer.id])).rows[0].jersey_number,sourceRow.jersey_number);
  await ok(btc,`/result-correction-requests/${pending.id}/review`,'PUT',{decision:'REJECTED',reviewReason:'Reject the conflicting proposed shirt; keep the current match lineup'});return{requestId:pending.id,error:response.body.error.code,originalJersey:sourceRow.jersey_number};
 });
 await check('COR-07','Score/event mismatch rolls back new events, histories, outbox and report changes atomically',async()=>{
  const event=(await mp.query('SELECT * FROM match_events WHERE supersedes_event_id=$1 AND voided_at IS NULL',[goal.id])).rows[0],before=(await mp.query('SELECT * FROM match_events WHERE match_id=$1 ORDER BY event_sequence',[matchId])).rows,reportBefore=(await mp.query('SELECT * FROM match_reports WHERE match_id=$1',[matchId])).rows[0];
  const proposal={homeScore:result.home_score,awayScore:result.away_score,eventChanges:[{eventId:event.id,expectedRevision:event.revision,teamId:event.team_id,playerId:event.player_id,eventType:'OWN_GOAL'}],reportChanges:{notes:'This value must never be committed'}};
  const pending=await require('../services/match-service/dist/services/matchService').requestMatchResultCorrection(matchId,proposal,'QA: deliberately mismatched goal correction must remain unapplied',final.referee_id);
  const response=await request(btc,`/result-correction-requests/${pending.id}/review`,'PUT',{decision:'APPROVED',reviewReason:'QA approval must be rejected because the proposed result contradicts the changed goal'});assert.equal(response.status,409);assert.equal(response.body.error.code,'CORRECTION_SCORE_EVENT_MISMATCH');
  assert.deepEqual((await mp.query('SELECT * FROM match_events WHERE match_id=$1 ORDER BY event_sequence',[matchId])).rows,before);assert.deepEqual((await mp.query('SELECT * FROM match_reports WHERE match_id=$1',[matchId])).rows[0],reportBefore);
  await ok(btc,`/result-correction-requests/${pending.id}/review`,'PUT',{decision:'REJECTED',reviewReason:'Reject the mismatched goal/result proposal; preserve the official report'});return{requestId:pending.id,error:response.body.error.code,sourceAndReportUnchanged:true};
 });
 fs.writeFileSync(dir+'/correction-fixture.json',JSON.stringify({matchId,tournamentId,managerEmail,refereeEmail,requestId:submitted.id},null,2));
};
