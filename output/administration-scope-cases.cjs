module.exports=async function({assert,check,randomUUID,ok,request,mp,dp,btc,captain,input,fixture,dir,login,dbRead}){
 const fs=require('node:fs'),effective=(await ok(btc,`/matches/${fixture.matchId}/operation-rules`)).rules;
 const match=(await mp.query('SELECT * FROM matches WHERE id=$1',[fixture.matchId])).rows[0],players=(await mp.query('SELECT player_id FROM lineups WHERE match_id=$1 AND team_id=$2',[fixture.matchId,match.home_team_id])).rows;
 const active=(await dp.query('SELECT player_id FROM suspensions WHERE tournament_id=$1 AND is_active',[fixture.tournamentId])).rows,player=players.find(p=>!active.some(s=>s.player_id===p.player_id));assert(player);
 const at=Date.now(),startDate=new Date(at+30*86400000).toISOString(),endDate=new Date(at+40*86400000).toISOString();let incident,decision;
 await check('SCOPE-01','Date-based manual sanction freezes the published scope and effective interval',async()=>{
  incident=(await ok(btc,`/matches/${fixture.matchId}/administrative-cases`,'POST',{kind:'REGULATION_VIOLATION',teamId:match.home_team_id,playerId:player.player_id,description:'QA scoped future disciplinary decision '+randomUUID(),evidence:'Controlled QA grounds for a future date-based measure'},201)).case;
  decision=(await ok(btc,'/disciplinary-decisions','POST',{administrativeCaseId:incident.id,expectedCaseVersion:incident.version,playerId:player.player_id,action:'QA future date-based measure',startDate,endDate,notes:'BTC documents the applicable regulation and future effective interval'},201)).decision;
  const stored=(await dp.query('SELECT * FROM suspensions WHERE id=$1',[decision.suspensionId])).rows[0];assert.equal(stored.scope_stage,effective.rules.values.disciplineScope==='STAGE'?match.stage:null);assert.equal(stored.rule_snapshot.scope,effective.rules.values.disciplineScope);assert.equal(stored.rule_snapshot.baseVersion,effective.base.regulationVersion);assert.equal(stored.start_date.toISOString(),startDate);assert.equal(stored.end_date.toISOString(),endDate);return{decisionId:decision.id,suspensionId:stored.id,scope:stored.rule_snapshot.scope,scopeStage:stored.scope_stage,startDate,endDate};
 });
 if(!decision)throw Error('Scoped sanction issue failed');
 await check('SCOPE-02','Player sees the future decision without being incorrectly marked suspended now',async()=>{
  await require('../services/match-service/dist/discipline/services/matchEventDisciplineOutbox').processMatchEventDisciplineOutbox(200);
  await require('../services/match-service/dist/discipline/services/disciplineWorkflowDelivery').processDisciplineWorkflowDelivery(200);
  const person=(await dbRead('sfl_team','SELECT user_id FROM players WHERE id=$1',[player.player_id]))[0],email=(await dbRead('sfl_user','SELECT email FROM users WHERE id=$1',[person.user_id]))[0].email,status=await ok(await login(email),`/players/${player.player_id}/tournaments/${fixture.tournamentId}/suspension`);assert.equal(status.isSuspended,false);assert(status.sanctions.some(s=>s.id===decision.suspensionId));return{email,isSuspended:status.isSuspended,decisionId:decision.id};
 });
 await check('SCOPE-03','A second active manual sanction is retained for review instead of silently compounded',async()=>{
  const other=(await ok(btc,`/matches/${fixture.matchId}/administrative-cases`,'POST',{kind:'REGULATION_VIOLATION',teamId:match.home_team_id,description:'QA concurrent measure safety gate '+randomUUID()},201)).case;
  const result=await request(btc,'/disciplinary-decisions','POST',{administrativeCaseId:other.id,expectedCaseVersion:other.version,playerId:player.player_id,action:'QA conflicting second measure',additionalMatchesSuspended:1,notes:'This overlapping measure requires a separate documented service decision'});assert.equal(result.status,409);assert.equal(result.body.error.code,'CONCURRENT_DISCIPLINE_REVIEW_REQUIRED');return{caseId:other.id,gate:result.body.error.code,limitation:'Mixed manual/automatic concurrent service remains a documented guarded gap, not a completed orchestration'};
 });
 const clock=require('../services/match-service/dist/services/matchOperationTime'),deadline=await require('../services/match-service/dist/services/complaintDeadlineService').complaintDeadline(fixture.matchId),point=Date.parse(deadline.anchoredAt)+deadline.hours*1800000;
 async function inWindow(work){const original=clock.matchOperationNow;clock.matchOperationNow=async()=>new Date(point);try{return await work();}finally{clock.matchOperationNow=original;}}
 let complaint,countDecision;
 await check('SCOPE-04','Complaint-based match-count measure also freezes the source scope',()=>inWindow(async()=>{
  const bans=(await dp.query('SELECT player_id FROM suspensions WHERE tournament_id=$1 AND is_active',[fixture.tournamentId])).rows,entry=players.find(p=>!bans.some(s=>s.player_id===p.player_id));assert(entry);
  complaint=(await ok(captain,'/complaints','POST',{...input,description:'QA scope of complaint-based disciplinary measure '+randomUUID()},201)).complaint;
  complaint=(await ok(btc,`/complaints/${complaint.id}/review`,'PUT',{status:'APPROVED',expectedVersion:complaint.version,decision:'Initial scoped measure based on the documented complaint',decisionReason:'BTC verified the complaint and applicable scope in the published regulation'})).complaint;
  countDecision=(await ok(btc,'/disciplinary-decisions','POST',{complaintId:complaint.id,playerId:entry.player_id,action:'QA scoped match-count measure',additionalMatchesSuspended:1,notes:'Documented complaint decision and source-stage scope from the published regulation'},201)).decision;
  const stored=(await dp.query('SELECT * FROM suspensions WHERE id=$1',[countDecision.suspensionId])).rows[0];assert.equal(stored.scope_stage,effective.rules.values.disciplineScope==='STAGE'?match.stage:null);assert.equal(stored.rule_snapshot.scope,effective.rules.values.disciplineScope);return{complaintId:complaint.id,suspensionId:stored.id,scope:stored.rule_snapshot.scope,clock:'QA dependency clock only; published rules unchanged'};
 }));
 await check('SCOPE-05','Final appeal can explicitly lift a related sanction and preserve the original decision',()=>inWindow(async()=>{
  assert(complaint&&countDecision);const appeal=(await ok(captain,`/complaints/${complaint.id}/appeals`,'POST',{description:'QA request to reconsider the scoped sanction with additional grounds'},201)).appeal;
  await ok(btc,`/complaint-appeals/${appeal.id}/review`,'PUT',{status:'APPROVED',decisionReason:'BTC accepts the documented additional grounds for reconsideration'});
  const reopened=(await ok(captain,`/tournaments/${fixture.tournamentId}/complaints?teamId=${match.home_team_id}`)).complaints.find(c=>c.id===complaint.id);
  await ok(btc,`/complaints/${complaint.id}/review`,'PUT',{status:'APPROVED',expectedVersion:reopened.version,decision:'Final decision explicitly lifts the reviewed sanction',decisionReason:'BTC final decision after reviewing the new grounds and existing scope',effect:{type:'LIFT_SUSPENSION',suspensionId:countDecision.suspensionId}});
  const final=(await ok(captain,`/complaints/${complaint.id}/appeals`)).appeal;assert.equal(final.originalDecision.decision,'Initial scoped measure based on the documented complaint');assert.equal(final.finalDecision.effect.type,'LIFT_SUSPENSION');assert.equal((await dp.query('SELECT is_active FROM suspensions WHERE id=$1',[countDecision.suspensionId])).rows[0].is_active,false);return{appealId:appeal.id,suspensionId:countDecision.suspensionId,effect:final.finalDecision.effect.type};
 }));
 fs.writeFileSync(dir+'/scope-fixture.json',JSON.stringify({matchId:fixture.matchId,tournamentId:fixture.tournamentId,incidentId:incident.id,decisionId:decision.id,suspensionId:decision.suspensionId,playerId:player.player_id},null,2));
};
