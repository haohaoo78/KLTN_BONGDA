"use strict";
/**
 * Bounded historical import, executed with `docker exec node` in the existing
 * official Match container. It opens no listener and changes no operating-system
 * clock, environment file, live process, PostgreSQL clock or persisted Demo time.
 * A process-local Date supplies the historical business milestones to unchanged
 * controllers. PostgreSQL audit/approval timestamps retain the actual import time.
 * All sports writes are performed by the current controllers/repositories.
 */
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const ROOT="/app",DIST=path.join(ROOT,"services/match-service/dist"),RealDate=Date;
let historicalNow=null;
class HistoricalDate extends RealDate{constructor(...args){super(...(args.length?args:[historicalNow??RealDate.now()]));}static now(){return historicalNow??RealDate.now();}}
const uuid=(key)=>{const b=createHash("sha256").update(`sanco-official-demo-v2:${key}`).digest().subarray(0,16);b[6]=(b[6]&15)|80;b[8]=(b[8]&63)|128;const h=b.toString("hex");return`${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;};
const id=a=>a?.userId??a?.id;
const mod=name=>require(path.join(DIST,name));
function at(value){const n=typeof value==="number"?value:RealDate.parse(value);assert(Number.isFinite(n),"Valid historical milestone required");historicalNow=n;}
async function invoke(controller,handler,actor,params={},body={}){
 assert(actor?.userId&&Array.isArray(actor.userRoles),"Verified actor required");let output,error,status=200;
 const req={...actor,params,body,query:{},headers:{},get:()=>undefined};
 const res={status(n){status=n;return this;},json(value){output=value;return this;},send(value){output=value;return this;},end(){return this;}};
 try{await controller[handler](req,res,e=>{error=e;});if(error)throw error;assert(status<400,`${handler}: HTTP${status}`);return output;}
 catch(e){e.message=`${handler} [match=${params.matchId??body.matchId??"n/a"}; action=${body.action??"n/a"}]: ${e.message}`;throw e;}
}
async function verifiedActor(account,role){
 assert(/^sancodemo\.[a-z0-9.]+@gmail\.com$/.test(account?.email??""),"Only manifest Gmail identifiers are in scope");
 const config=mod("config").config,response=await fetch(new URL(`/internal/users/${encodeURIComponent(id(account))}/organizational-access`,config.authServiceUrl),{
  headers:{"x-gateway-internal-key":config.internalApiKey},signal:AbortSignal.timeout(10000)});
 assert(response.ok,"Actual Auth organizational access required");const actual=await response.json();
 assert.equal(actual.userId,id(account));assert(actual.roles.includes(role)&&actual.isActive&&actual.emailVerified&&actual.accountStatus==="ACTIVE",`Active ${role} required`);
 return{userId:actual.userId,userRoles:actual.roles};
}
async function scope(command){
 assert.equal(command.namespace,"sanco-official-demo-v2");assert.equal(command.seedAuthorized,"OFFICIAL_RESET_COMPLETED_EMAIL_DISABLED");
 assert(/^[A-Za-z0-9._-]+$/.test(command.runId??""));
 assert.equal(command.runId,process.env.SFL_OFFICIAL_SEED_RUN_ID);
 assert.equal(command.namespace,process.env.SFL_OFFICIAL_SEED_NAMESPACE);
 assert.equal(process.env.SFL_DATA_MODE,"demo");
 const targets = JSON.parse(process.env.SFL_OFFICIAL_SEED_TARGETS ?? "{}");
 for (const [variable, logical] of [["DATABASE_URL","sfl_match"],["SCHEDULING_DATABASE_URL","sfl_scheduling"],["DISCIPLINE_DATABASE_URL","sfl_discipline"]]) {
  assert.match(targets[logical] ?? "", /^sfl_demo_/);
  assert.equal(new URL(process.env[variable]).pathname, "/" + targets[logical]);
 }
 const config=mod("config").config;
 assert(config.internalApiKey,"Existing internal integration must be configured");
 const response=await fetch(new URL(`/tournaments/${command.tournamentId}`,config.tournamentServiceUrl),{headers:{"x-gateway-internal-key":config.internalApiKey},signal:AbortSignal.timeout(10000)});
 assert(response.ok,"Actual tournament required");const tournament=(await response.json()).tournament;
 assert(tournament?.name.startsWith("TEST 04 – Nội bộ IUH:"),"Only the official TEST04 may be replayed");
 assert.equal(tournament.createdBy,id(command.actor));assert(["PREPARING","IN_PROGRESS"].includes(tournament.status));
 const q=mod("lib/db").getPool(),matches=(await q.query("SELECT id,status FROM matches WHERE tournament_id=$1",[command.tournamentId])).rows;
 assert.equal(matches.length,8,"Official TEST04 has exactly8 fixtures");
 const demo=(await q.query("SELECT 1 FROM match_demo_times d JOIN matches m ON m.id=d.match_id WHERE m.tournament_id=$1 AND d.enabled",[command.tournamentId])).rowCount;
 assert.equal(demo,0,"Historical replay must not combine with persisted Demo offsets");
 return{tournament,matches,actor:await verifiedActor(command.actor,"BTC")};
}
async function schedule(command,context){
 const scheduling=mod("scheduling/services/schedulingService"),controller=mod("scheduling/controllers/schedulingController").schedulingController,
  engine=mod("scheduling/controllers/schedulingEngineController").schedulingEngineController;
 at(command.historicalAt);const params={tournamentId:command.tournamentId};
 assert.deepEqual(Object.keys(command.entries).sort(),context.matches.map(m=>m.id).sort());
 let current=await scheduling.getOfficialScheduleContext(command.tournamentId);
 if(current.schedulePublishedAt){assert.equal(current.schedules.filter(s=>s.status==="PUBLISHED").length,8);return{mode:"schedule",alreadyPublished:true,count:8};}
 if(!current.resources)await invoke(controller,"saveTournamentScheduleResources",context.actor,params,{expectedRevision:null,resources:command.resources});
 current=await scheduling.getOfficialScheduleContext(command.tournamentId);
 await invoke(engine,"officialSaveDraft",context.actor,params,{entries:command.entries,baseSignature:current.baseSignature});
 await invoke(controller,"publishTournamentSchedules",context.actor,params,{});
 current=await scheduling.getOfficialScheduleContext(command.tournamentId);assert(current.schedulePublishedAt);assert.equal(current.schedules.filter(s=>s.status==="PUBLISHED").length,8);
 return{mode:"schedule",count:8,drawVersionId:current.drawVersionId,resourceRevision:current.resourceRevision,schedules:current.schedules.map(s=>({matchId:s.matchId,scheduledDate:s.scheduledDate,status:s.status,venueId:s.venueId}))};
}
async function drain(tournamentId){
 const outbox=mod("discipline/services/matchEventDisciplineOutbox"),pool=mod("lib/db").getPool();
 for(let n=0;n<90;n++){await outbox.processMatchEventDisciplineOutbox(200);const pending=(await pool.query("SELECT COUNT(*)::int AS n FROM match_event_discipline_outbox WHERE payload->>'tournamentId'=$1 AND processed_at IS NULL",[tournamentId])).rows[0].n;
  if(!pending)return;await new Promise(resolve=>setTimeout(resolve,1000));}
 throw Error("Discipline outbox did not drain; retain seed evidence and inspect actual error");
}
async function replayMatch(command,spec,organizer){
 const matches=mod("services/matchService"),squads=mod("controllers/matchSquadController").matchSquadController,
  controller=mod("controllers/matchController").matchController,lineup=mod("controllers/lineupController").lineupController,
  shootController=mod("controllers/matchShootoutController").matchShootoutController,
  clockRepo=mod("repositories/matchClockRepository"),reportRepo=mod("repositories/matchReportRepository"),shootRepo=mod("repositories/matchShootoutRepository"),pool=mod("lib/db").getPool();
 let match=await matches.getMatch(spec.matchId);assert.equal(match.tournamentId,command.tournamentId);assert.notEqual(spec.matchId,command.finalMatchId);
 const referee=await verifiedActor(spec.referee,"REFEREE"),kickoff=RealDate.parse(spec.scheduledAt),params={matchId:spec.matchId};
 if(["VERIFIED","LOCKED"].includes(match.status)){const r=await matches.getMatchResult(spec.matchId),p=await reportRepo.findMatchReportByMatchId(spec.matchId);assert.equal(r.status,"APPROVED");assert.equal(p?.status,"APPROVED");assert.equal(r.homeScore,spec.score[0]);assert.equal(r.awayScore,spec.score[1]);return{matchId:spec.matchId,resumed:true};}
 let clock=await clockRepo.getMatchClock(spec.matchId);
 const sheets=[];
 if(clock.phase==="NOT_STARTED"){
  at(kickoff-20*60000);
  for(const teamId of[match.homeTeamId,match.awayTeamId]){
   const team=command.teams[teamId];assert(team,"Participant must be one of eight manifest IUH teams");const captain=await verifiedActor(team.captain,"TEAM_CAPTAIN"),p={...params,teamId};
   let view=await invoke(squads,"workspace",captain,p),entries=view.squad.entries;
   if(view.squad.status!=="SUBMITTED"){
    const eligible=view.roster.players.filter(x=>x.eligible),starters=new Set([1,3,4,8,9,10,16]);
    const shirt=x=>Number(x.jerseyNumber??x.jerseyNumberSnapshot);
    assert.equal(eligible.length,18,"The official tournament roster must have18 eligible entries before each historical match");
    entries=eligible.map(player=>({playerId:player.id,jerseyNumber:shirt(player),position:player.position??(shirt(player)<=2?"GK":"DEF"),isStarting:starters.has(shirt(player))}));
    assert.equal(entries.filter(e=>e.isStarting).length,7);assert(entries.some(e=>e.jerseyNumber===8&&e.isStarting));
    await invoke(squads,"save",captain,p,{expectedRevision:view.squad.revision,entries,submit:true});
   }
   sheets.push({teamId,entries});
  }
  at(kickoff-10*60000);
  for(const sheet of sheets){const p={...params,teamId:sheet.teamId};let view=await invoke(squads,"workspace",referee,p);
   if(!view.squad.reviewedAt){for(const entry of sheet.entries)await invoke(squads,"fieldCheck",referee,{...p,playerId:entry.playerId},{status:"PRESENT_VALID"});
    view=await invoke(squads,"workspace",referee,p);await invoke(squads,"review",referee,p,{action:"APPROVE",expectedRevision:view.squad.revision,note:"Đối chiếu danh sách18 người và kiểm tra có mặt hợp lệ tại sân."});}
  }
  match=await matches.getMatch(spec.matchId);assert.equal(match.status,"LINEUP_CONFIRMED");
  at(kickoff);clock=(await invoke(controller,"applyMatchClockAction",referee,params,{action:"START_MATCH",expectedVersion:(await clockRepo.getMatchClock(spec.matchId)).version})).clock;
 }
 const entries=(await pool.query("SELECT team_id,player_id,jersey_number,is_starting FROM lineups WHERE match_id=$1",[spec.matchId])).rows;
 const player=(teamId,shirt)=>{const p=entries.find(e=>e.team_id===teamId&&e.jersey_number===shirt);assert(p,`Lineup shirt${shirt} required`);return p.player_id;};
 async function act(action,time){at(time);let c=await clockRepo.getMatchClock(spec.matchId);
  // The current clock requires an explicit declaration, including zero minutes.
  // Historical fixtures contain no interruptions; do not bypass the domain guard.
  if(action==="END_PERIOD"&&["FIRST_HALF","SECOND_HALF"].includes(c.phase)&&!c.addedTimeDeclaredAt){
   const rules=await mod("services/matchOperationRulesService").getEffectiveMatchRules(spec.matchId);
   if(rules.rules.values.addedTime==="REFEREE_ALLOWANCE")c=(await invoke(controller,"applyMatchClockAction",referee,params,{action:"DECLARE_ADDED_TIME",addedTimeSeconds:0,expectedVersion:c.version})).clock;
  }
  return(await invoke(controller,"applyMatchClockAction",referee,params,{action,expectedVersion:c.version})).clock;}
 async function event(step,teamId,shirt,type,time,extra={}){at(time);const c=await clockRepo.getMatchClock(spec.matchId);return invoke(lineup,"createMatchEvent",referee,{},
  {matchId:spec.matchId,teamId,playerId:player(teamId,shirt),eventType:type,operationId:uuid(`${spec.matchId}:${step}`),phase:c.phase,expectedClockVersion:c.version,...extra});}
 clock=await clockRepo.getMatchClock(spec.matchId);
 if(clock.phase==="FIRST_HALF"){
  const goals=[...Array(spec.score[0]).fill(match.homeTeamId),...Array(spec.score[1]).fill(match.awayTeamId)];
  for(let i=0;i<goals.length;i++)await event(`goal${i}`,goals[i],i%2?9:16,"GOAL",kickoff+(5+i*3)*60000,{description:"Bàn thắng hợp lệ từ cầu thủ đang thi đấu."});
  clock=await act("END_PERIOD",kickoff+25*60000);
 }
 if(clock.phase==="HALF_TIME")clock=await act("START_NEXT_PERIOD",kickoff+35*60000);
 if(clock.phase==="SECOND_HALF"){
  await event("substitution",match.homeTeamId,3,"SUBSTITUTION_OUT",kickoff+40*60000,{relatedPlayerId:player(match.homeTeamId,5),description:"Thay người trong số cầu thủ và cơ hội được phép."});
  await event("yellow",match.awayTeamId,4,"YELLOW_CARD",kickoff+43*60000,{description:"Cảnh cáo hành vi phi thể thao trong tình huống tranh bóng."});
  if(spec.redShirt)await event("red",match.homeTeamId,spec.redShirt,"RED_CARD",kickoff+47*60000,{description:"Truất quyền trực tiếp vì lỗi nghiêm trọng; thi đấu thiếu người đến hết trận, treo giò trận tiếp theo."});
  clock=await act("END_PERIOD",kickoff+60*60000);
 }
 if(spec.shootout&&clock.phase==="REGULATION_COMPLETE")clock=await act("START_PENALTIES",kickoff+61*60000);
 if(spec.shootout&&clock.phase==="PENALTIES"){
  at(kickoff+62*60000);let w=await shootRepo.getShootoutWorkspace(spec.matchId);
  if(!w.current){const keepers=Object.fromEntries([match.homeTeamId,match.awayTeamId].map(teamId=>[teamId,player(teamId,1)]));
   await invoke(shootController,"change",referee,params,{action:"SETUP",operationId:uuid(`${spec.matchId}:shootout-setup`),expectedVersion:0,expectedClockVersion:(await clockRepo.getMatchClock(spec.matchId)).version,firstTeamId:match.homeTeamId,eligiblePlayerIds:w.candidates.map(p=>p.playerId),keepers});}
  const outcomes=[true,true,true,true,true,true,true,false,false,false];
  for(let i=0;i<10;i++){w=await shootRepo.getShootoutWorkspace(spec.matchId);if(w.current.winnerTeamId)break;
   const turn=w.current.attempts.filter(a=>a.outcome!=="VOID"&&a.outcome!=="RETAKE").length;
   at(kickoff+(63+turn)*60000);await invoke(shootController,"change",referee,params,{action:"KICK",operationId:uuid(`${spec.matchId}:kick${turn}`),expectedVersion:w.current.version,
    expectedClockVersion:(await clockRepo.getMatchClock(spec.matchId)).version,playerId:w.current.nextPlayerIds[0],scored:outcomes[turn]});}
  w=await shootRepo.getShootoutWorkspace(spec.matchId);assert.equal(w.current.winnerTeamId,match.homeTeamId);assert.deepEqual(w.current.score,{home:4,away:3});
  clock=await act("END_PERIOD",kickoff+74*60000);
 }else if(clock.phase==="REGULATION_COMPLETE")clock=await act("END_MATCH",kickoff+60*60000);
 assert.equal((await matches.getMatch(spec.matchId)).status,"FINISHED");
 at(kickoff+80*60000);let report=await reportRepo.findMatchReportByMatchId(spec.matchId);
 if(!report||["DRAFT","REVISION_REQUIRED"].includes(report.status))report=(await invoke(lineup,"createMatchReport",referee,{},
  {matchId:spec.matchId,action:"SUBMIT",expectedVersion:report?.version??0,operationId:uuid(`${spec.matchId}:report`),requiresOrganizerReview:true,
   attendance:120,weather:"Trời quang",notes:"Biên bản kiểm thử được tổng hợp từ sự kiện và đội hình chính thức. Trọng tài chuyển BTC IUH đối chiếu, duyệt theo luồng biên bản cần BTC xử lý."})).report;
 if(report.status==="PENDING")report=(await invoke(lineup,"reviewMatchReport",organizer,{id:report.id},{status:"APPROVED",expectedVersion:report.version,
  operationId:uuid(`${spec.matchId}:btc-review`),reviewNote:"BTC IUH đã đối chiếu diễn biến, đội hình và tỷ số theo biên bản; công nhận kết quả kiểm thử."})).report;
 assert.equal(report.status,"APPROVED");assert.equal(report.verifiedBy,organizer.userId);assert.equal(report.submissionSnapshots.length,1);
 const result=await matches.getMatchResult(spec.matchId);assert.equal(result.status,"APPROVED");assert.equal(result.homeScore,spec.score[0]);assert.equal(result.awayScore,spec.score[1]);
 if(spec.shootout){assert.equal(result.homePenaltyScore,4);assert.equal(result.awayPenaltyScore,3);}
 await drain(command.tournamentId);
 return{matchId:spec.matchId,status:"VERIFIED",reportId:report.id,snapshotCount:report.submissionSnapshots.length,score:spec.score,penalties:spec.shootout?[4,3]:null,actualEndedAt:(await clockRepo.getMatchClock(spec.matchId)).actualEndedAt};
}
async function replay(command,context){
 assert.equal(command.matches.length,7);assert.equal(new Set(command.matches.map(m=>m.matchId)).size,7);
 assert(context.matches.some(m=>m.id===command.finalMatchId));const evidence=[];
 for(const spec of command.matches){assert(context.matches.some(m=>m.id===spec.matchId));evidence.push(await replayMatch(command,spec,context.actor));}
 historicalNow=null;await drain(command.tournamentId);
 const pool=mod("lib/db").getPool(),final=await mod("services/matchService").getMatch(command.finalMatchId),teams=command.teams;
 assert.equal(teams[final.homeTeamId].key,"T01");assert.equal(teams[final.awayTeamId].key,"T05");assert.equal(final.status,"SCHEDULED");
 const clean=(await pool.query(`SELECT (SELECT COUNT(*) FROM match_squads WHERE match_id=$1)::int AS squads,(SELECT COUNT(*) FROM lineups WHERE match_id=$1)::int AS lineups,
  (SELECT COUNT(*) FROM match_events WHERE match_id=$1)::int AS events,(SELECT COUNT(*) FROM match_results WHERE match_id=$1)::int AS results,
  (SELECT COUNT(*) FROM match_reports WHERE match_id=$1)::int AS reports,(SELECT COUNT(*) FROM match_player_field_checks WHERE match_id=$1)::int AS checks`,[command.finalMatchId])).rows[0];
 assert(Object.values(clean).every(n=>n===0),"Final must remain untouched");
 const deadlines=[];for(const spec of command.matches){const d=await mod("services/complaintDeadlineService").complaintDeadline(spec.matchId);assert(d.expired,"Historical complaint window must be closed at actual wall time");deadlines.push({matchId:spec.matchId,...d});}
 const red=(await pool.query("SELECT player_id FROM match_events WHERE match_id=$1 AND event_type='RED_CARD' AND voided_at IS NULL",[command.matches[4].matchId])).rows;
 assert.equal(red.length,1);assert(await mod("discipline/services/disciplineService").checkPlayerSuspension(red[0].player_id,command.tournamentId,command.finalMatchId));
 return{mode:"matches",completed:evidence,complaintDeadlines:deadlines,final:{matchId:command.finalMatchId,...clean,status:final.status},suspendedPlayerId:red[0].player_id,
  historicalMethod:"One-shot existing controllers with process-local historical business Date; PostgreSQL audit and approval timestamps retain import time; no persisted Demo offsets"};
}
async function main(){const command=JSON.parse(fs.readFileSync(0,"utf8"));
 global.Date=HistoricalDate;try{const context=await scope(command);const result=command.mode==="schedule"?await schedule(command,context):command.mode==="matches"?await replay(command,context):assert.fail("Unknown replay mode");
  process.stdout.write(`OFFICIAL_REPLAY_RESULT=${JSON.stringify(result)}\n`);
 }finally{global.Date=RealDate;for(const name of["lib/db","scheduling/lib/db","discipline/lib/db"])await mod(name).closePool();}}
if(require.main===module)main().catch(error=>{process.stderr.write(`Official historical replay failed: ${error.code??error.name}: ${error.message}\n`);process.exitCode=1;});
module.exports={uuid};
