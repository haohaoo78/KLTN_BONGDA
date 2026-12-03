"use strict";
// Inert on import. These helpers make SELECT/GET observations only; the only
// writes are sanitized run evidence and the existing generated documentation.
const {createHash}=require("node:crypto");
const DATABASES=["sfl_auth","sfl_user","sfl_team","sfl_tournament","sfl_match","sfl_scheduling","sfl_discipline","sfl_notification"];
const NAMESPACE="sanco-official-demo-v2";
function insist(value,message){if(!value)throw Error(`[official524/rerun] ${message}`);}
function equal(a,b,message){insist(a===b,`${message}: expected ${b}, observed ${a}`);}
function canonical(value){if(Array.isArray(value))return value.map(canonical);if(value&&typeof value==="object")return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));return value;}
const digest=value=>createHash("sha256").update(JSON.stringify(canonical(value))).digest("hex");
const sorted=(rows,key)=>[...rows].sort((a,b)=>String(a[key]).localeCompare(String(b[key])));
const {postgresDateOnly:day,hoChiMinhDate}=require("./calendar.cjs");
const dayOffset=(value,base)=>Math.round((Date.parse(`${day(value)}T12:00:00Z`)-Date.parse(`${base}T12:00:00Z`))/86400000);
const validTime=value=>typeof value==="string"&&Number.isFinite(Date.parse(value));
async function reads(ctx,specs){const outcomes=await Promise.allSettled(specs.map(async([db,query,params=[]])=>(await ctx.sql(db,query,params)).rows));return outcomes.map((o,i)=>{if(o.status==="rejected")throw Error(`[official524/rerun] Observation failed for ${specs[i][0]} (${o.reason.code??"database error"})`);return o.value;});}
function completedEvidence(state){
 const v=state.verification??{},initial=v.initial,access=v.access,permissions=v.permissions;
 insist(initial?.passed===true&&validTime(initial.completedAt)&&initial.checks?.length>0&&initial.checks.every(x=>x.passed===true),"Actual initial-data verification must already have passed");
 for(const[key,n]of Object.entries({accounts:524,teams:24,players:480,tournaments:4,pendingRegistrations:37,approvedRegistrations:8,fixtures:8,completedMatches:7,reportSnapshots:7}))equal(initial.counts?.[key],n,`Previously observed invariant ${key}`);
 insist(initial.databases?.length===8&&JSON.stringify(initial.databases.map(d=>d.name).sort())===JSON.stringify([...DATABASES].sort())&&initial.databases.every(d=>d.tables>0),"Actual initial verification must cover all eight retained schemas");
 insist(access?.passed===true&&access.total===524&&access.tested===524&&access.successful===524&&access.failed===0&&validTime(access.completedAt),"All524 actual login/session checks must already have passed");
 insist(access.results?.length===524&&new Set(access.results.map(x=>x.key)).size===524&&access.results.every(x=>x.result==="LOGIN_OK"),"Complete per-account successful login evidence is required");
 insist(permissions?.passed===true&&permissions.checks?.length>=30&&permissions.checks.every(x=>x.passed===true&&typeof x.endpoint==="string"&&[200,401,403,404,409].includes(x.status))&&validTime(permissions.completedAt),"Actual read-only permission checks must already have passed");
 return{initialCompletedAt:initial.completedAt,accessCompletedAt:access.completedAt,permissionsCompletedAt:permissions.completedAt};
}
function manifestShape(manifest){
 equal(manifest.namespace,NAMESPACE,"Official manifest namespace");
 return{namespace:NAMESPACE,
  accounts:sorted(manifest.accounts.map(a=>({key:a.key,email:a.email,fullName:a.fullName,studentId:a.studentId,roles:[...a.roles].sort(),institutionKey:a.institutionKey??null,teamKey:a.teamKey??null,jerseyNumber:a.jerseyNumber??null,position:a.position??null})),"key"),
  teams:sorted(manifest.teams.map(t=>({key:t.key,name:t.name,institutionKey:t.institutionKey,captainKey:t.captainKey,memberKeys:[...t.memberKeys].sort(),rosterKeys:[...t.rosterKeys].sort()})),"key"),
  tournaments:sorted(manifest.tournaments.map(t=>({key:t.key,name:t.name,ownerKey:t.btcKey,scope:t.scope,format:t.format,footballFormat:t.footballFormat,teamKeys:[...t.teamKeys].sort(),minTeams:t.minTeams,maxTeams:t.maxTeams,thirdPlaceMatch:t.thirdPlaceMatch,roundRobinLegs:t.roundRobinLegs??1,startOffset:dayOffset(t.startDate,manifest.baseDate),endOffset:dayOffset(t.endDate,manifest.baseDate)})),"key")};
}
async function refreshDocuments(ctx){
 insist(typeof ctx.save==="function","Context save function required");await ctx.save();
 // Existing generator reads verification.rerun/emptyBootstrap. It receives only
 // observed flags here; the helper never sets PASS from a manifest comparison.
 const {writeDocuments}=require("./documents.cjs");await writeDocuments(ctx.root,ctx.manifest,ctx.state);
}

/** Call after the FIRST completed verification and BEFORE resetting that data. */
async function captureObservedDataset(ctx){
 insist(ctx?.state&&ctx.manifest&&typeof ctx.sql==="function"&&typeof ctx.api==="function","A live official context is required");
 const state=ctx.state,manifest=ctx.manifest,verification=completedEvidence(state),manifestData=manifestShape(manifest);
 insist(state.runId&&manifest.baseDate,"Run ID and its preserved day D are required");
 const [users,teams,players,tournaments,registrations,matches,events,lineups,schedules,crew,publications,shootouts,reviewRows]=await reads(ctx,[
  ["sfl_user",`SELECT u.id,u.email,u.full_name,u.student_id,u.institution_id,u.is_active,u.email_verified,u.account_status,
   ARRAY(SELECT role FROM user_roles WHERE user_id=u.id ORDER BY role) AS roles FROM users u ORDER BY u.id`],
  ["sfl_team","SELECT id,name,captain_id,institution_id,is_active,max_players FROM teams"],
  ["sfl_team","SELECT id,user_id,team_id,full_name,student_id,jersey_number,position,left_at FROM players"],
  ["sfl_tournament","SELECT id,name,created_by,scope,football_format,competition_format,status,start_date::text AS start_date,end_date::text AS end_date,min_teams,max_teams FROM tournaments"],
  ["sfl_team","SELECT id,team_id,tournament_id,status FROM team_registrations"],
  ["sfl_match",`SELECT m.id,m.tournament_id,m.home_team_id,m.away_team_id,m.status,b.slot_type,b.round_number,b.position,b.winner_team_id,
   r.status AS result_status,r.home_score,r.away_score,r.home_penalty_score,r.away_penalty_score,
   p.id AS report_id,p.status AS report_status,p.verified_by,p.requires_organizer_review,
   CASE WHEN p.id IS NULL THEN 0 ELSE jsonb_array_length(p.submission_snapshots) END AS snapshot_count
   FROM matches m JOIN match_bracket_slots b ON b.match_id=m.id LEFT JOIN match_results r ON r.match_id=m.id LEFT JOIN match_reports p ON p.match_id=m.id`],
  ["sfl_match","SELECT match_id,team_id,player_id,related_player_id,event_type,phase,period_elapsed_seconds,minute,voided_at FROM match_events ORDER BY COALESCE(logical_sequence,event_sequence)"],
  ["sfl_match","SELECT match_id,team_id,player_id,jersey_number,position,is_starting FROM lineups"],
  ["sfl_scheduling","SELECT id,match_id,status,scheduled_date FROM schedules"],
  ["sfl_scheduling","SELECT schedule_id,referee_id FROM schedule_referee_assignments WHERE is_active=TRUE"],
  ["sfl_scheduling","SELECT schedule_id FROM schedule_referee_publications"],
  ["sfl_match","SELECT match_id,state FROM match_shootouts"],
  ["sfl_match","SELECT report_id,status,reviewed_by FROM match_report_reviews"]]);
 const accountDefs=new Map(manifest.accounts.map(a=>[a.id,a])),accountKey=new Map(manifest.accounts.map(a=>[a.id,a.key]));
 const teamKey=new Map(manifest.teams.map(t=>[state.teams[t.key]?.id,t.key])),tourKey=new Map(manifest.tournaments.map(t=>[state.tournaments[t.key]?.id,t.key])),schoolKey=new Map(Object.values(state.institutions).map(s=>[s.id,s.key]));
 const playerKey=new Map(players.map(p=>[p.id,accountKey.get(p.user_id)]));
 insist(!teamKey.has(undefined)&&!tourKey.has(undefined),"Actual run team/tournament identities must be recorded");
 equal(users.length,524,"Observed accounts");equal(teams.length,24,"Observed clubs");equal(players.length,480,"Observed players");equal(tournaments.length,4,"Observed tournaments");equal(registrations.length,45,"Observed registrations");equal(matches.length,8,"Observed bracket fixtures");
 const identity=sorted(users.map(u=>{const a=accountDefs.get(u.id);insist(a, "Observed account is outside the official manifest");equal(u.email,a.email,`Observed email ${a.key}`);equal(u.full_name,a.fullName,`Observed name ${a.key}`);equal(u.student_id,a.studentId,`Observed student ID ${a.key}`);equal(JSON.stringify([...u.roles].sort()),JSON.stringify([...a.roles].sort()),`Observed roles ${a.key}`);insist(u.is_active&&u.email_verified&&u.account_status==="ACTIVE","Observed accounts must be active and verified");
  return{key:a.key,email:u.email,fullName:u.full_name,studentId:u.student_id,roles:[...u.roles].sort(),institutionKey:u.institution_id?schoolKey.get(u.institution_id):null};}),"key");
 const observedTeams=sorted(teams.map(t=>{const key=teamKey.get(t.id),def=manifest.teams.find(d=>d.key===key);insist(def,"Observed team does not belong to this run; capture must precede its reset");equal(t.name,def.name,"Observed team name");insist(t.is_active&&t.max_players===20,"Observed active 20-player club");return{key,name:t.name,captainKey:accountKey.get(t.captain_id),institutionKey:schoolKey.get(t.institution_id),maxPlayers:t.max_players};}),"key");
 const observedPlayers=sorted(players.map(p=>{const key=accountKey.get(p.user_id),def=accountDefs.get(p.user_id),clubKey=teamKey.get(p.team_id);insist(key&&clubKey&&def?.roles.includes("PLAYER"),"Observed player identity/team is outside this run");equal(p.jersey_number,def.jerseyNumber,"Observed stable player shirt");equal(p.position,def.position,"Observed stable player position");equal(p.full_name,def.fullName,"Observed stable player name");insist(!p.left_at,"Observed membership must be active");return{key,teamKey:clubKey,fullName:p.full_name,email:def.email,studentId:p.student_id,jerseyNumber:p.jersey_number,position:p.position};}),"key");
 const observedTournaments=sorted(tournaments.map(t=>{const key=tourKey.get(t.id),def=manifest.tournaments.find(d=>d.key===key);insist(def,"Observed tournament does not belong to this run; capture must precede its reset");equal(t.name,def.name,"Observed tournament name");equal(t.created_by,state.accounts.btc.id,"Observed single IUH organizer");equal(t.status,key==="TEST04"?"IN_PROGRESS":"OPEN_REGISTRATION","Observed tournament stage");const rs=registrations.filter(r=>r.tournament_id===t.id);return{key,name:t.name,ownerKey:accountKey.get(t.created_by),scope:t.scope,format:t.competition_format,footballFormat:t.football_format,status:t.status,startOffset:dayOffset(t.start_date,manifest.baseDate),endOffset:dayOffset(t.end_date,manifest.baseDate),minTeams:t.min_teams,maxTeams:t.max_teams,pending:rs.filter(r=>r.status==="PENDING").length,approved:rs.filter(r=>r.status==="APPROVED").length,teamKeys:rs.map(r=>teamKey.get(r.team_id)).sort()};}),"key");
 const history=matches.filter(m=>m.status==="VERIFIED");equal(history.length,7,"Observed completed matches");equal(matches.filter(m=>m.result_status==="APPROVED").length,7,"Observed approved results");equal(matches.filter(m=>m.report_status==="APPROVED").length,7,"Observed approved reports");equal(reviewRows.length,7,"Observed real report reviews");equal(events.length,41,"Observed canonical events");insist(events.every(e=>!e.voided_at),"No additional voided seed events");equal(lineups.length,252,"Observed historical match entries");equal(schedules.length,8,"Observed official schedules");equal(crew.length,7,"Observed published referee assignments");equal(publications.length,7,"Observed referee publications");
 const matchKey=m=>`${m.slot_type}:${m.round_number}:${m.position}:${teamKey.get(m.home_team_id)}:${teamKey.get(m.away_team_id)}`;
 const matchKeyById=new Map(matches.map(m=>[m.id,matchKey(m)]));
 const sports=sorted(matches.map(m=>{insist(tourKey.get(m.tournament_id)==="TEST04","Only TEST04 has sports state");if(m.status==="VERIFIED")insist(m.report_status==="APPROVED"&&m.result_status==="APPROVED"&&m.snapshot_count===1&&m.verified_by===state.accounts.btc.id&&m.requires_organizer_review,"Observed canonical BTC-approved snapshot required");
  return{key:matchKey(m),status:m.status,homeTeamKey:teamKey.get(m.home_team_id),awayTeamKey:teamKey.get(m.away_team_id),winnerTeamKey:m.winner_team_id?teamKey.get(m.winner_team_id):null,homeScore:m.home_score,awayScore:m.away_score,homePenaltyScore:m.home_penalty_score,awayPenaltyScore:m.away_penalty_score,resultStatus:m.result_status,reportStatus:m.report_status,snapshotCount:m.snapshot_count,
   events:events.filter(e=>e.match_id===m.id).map(e=>({type:e.event_type,teamKey:teamKey.get(e.team_id),playerKey:playerKey.get(e.player_id),relatedPlayerKey:e.related_player_id?playerKey.get(e.related_player_id):null,phase:e.phase,periodElapsedSeconds:e.period_elapsed_seconds,minute:e.minute})),
   lineups:sorted(lineups.filter(l=>l.match_id===m.id).map(l=>({playerKey:playerKey.get(l.player_id),teamKey:teamKey.get(l.team_id),jerseyNumber:l.jersey_number,position:l.position,isStarting:l.is_starting})),"playerKey")};}),"key");
 const finalId=state.finalMatchId??state.finalMatch?.matchId,final=matches.find(m=>m.id===finalId),finalSchedule=schedules.find(s=>s.match_id===finalId);insist(final&&finalSchedule,"Observed final identity and schedule required");equal(final.status,"SCHEDULED","Observed final stage");equal(teamKey.get(final.home_team_id),"T01","Observed final home");equal(teamKey.get(final.away_team_id),"T05","Observed final away");insist(final.winner_team_id===null&&final.result_status===null&&final.report_status===null,"Observed final has no winner/result/report");equal(finalSchedule.status,"PUBLISHED","Observed final published schedule");insist(new Date(finalSchedule.scheduled_date).getTime()>Date.now(),"Observed final remains in the future");equal(dayOffset(hoChiMinhDate(finalSchedule.scheduled_date),manifest.baseDate),1,"Observed final D+1");
 insist(!crew.some(r=>r.schedule_id===finalSchedule.id)&&!publications.some(r=>r.schedule_id===finalSchedule.id),"Observed final remains unassigned");
 const [clean]=await reads(ctx,[["sfl_match",`SELECT
  (SELECT COUNT(*)::int FROM match_squads WHERE match_id=$1) AS squads,(SELECT COUNT(*)::int FROM lineups WHERE match_id=$1) AS lineups,
  (SELECT COUNT(*)::int FROM match_player_field_checks WHERE match_id=$1) AS field_checks,(SELECT COUNT(*)::int FROM match_events WHERE match_id=$1) AS events,
  (SELECT COUNT(*)::int FROM match_results WHERE match_id=$1) AS results,(SELECT COUNT(*)::int FROM match_reports WHERE match_id=$1) AS reports,
  (SELECT COUNT(*)::int FROM match_clock_action_history WHERE match_id=$1) AS clock_actions,(SELECT COUNT(*)::int FROM match_shootouts WHERE match_id=$1) AS shootouts,
  (SELECT COUNT(*)::int FROM match_clock_states WHERE match_id=$1 AND (phase<>'NOT_STARTED' OR version<>0 OR actual_started_at IS NOT NULL)) AS started_clocks`,[finalId]]]);
 insist(Object.values(clean[0]).every(n=>n===0),"Final sports state must actually remain untouched");
 const eligibility={};for(const key of["T01","T05"]){const response=await ctx.api("btc","GET",`/matches/${finalId}/squads/${state.teams[key].id}`);equal(response.squad.entries.length,0,"Read-only eligibility leaves final sheets empty");eligibility[key]=response.roster.players.filter(p=>p.eligible).map(p=>playerKey.get(p.id)).sort();equal(eligibility[key].length,key==="T01"?17:18,`Actual eligible final players ${key}`);insist(eligibility[key].every(Boolean),"Every eligible player has its observed account key");}
 insist(!eligibility.T01.includes("t01.player08"),"Observed suspended player is excluded from final eligibility");
 equal(shootouts.length,1,"Observed single shootout");equal(shootouts[0].state.attempts.length,10,"Observed ten individual kicks");
 const observedCounts={accounts:users.length,teams:teams.length,players:players.length,tournaments:tournaments.length,registrations:registrations.length,pendingRegistrations:registrations.filter(r=>r.status==="PENDING").length,approvedRegistrations:registrations.filter(r=>r.status==="APPROVED").length,
  fixtures:matches.length,completedMatches:history.length,approvedReports:matches.filter(m=>m.report_status==="APPROVED").length,reportSnapshots:matches.reduce((n,m)=>n+m.snapshot_count,0),reportReviews:reviewRows.length,events:events.length,fieldGoals:events.filter(e=>["GOAL","PENALTY_GOAL","OWN_GOAL"].includes(e.event_type)).length,
  yellowCards:events.filter(e=>e.event_type==="YELLOW_CARD").length,redCards:events.filter(e=>e.event_type==="RED_CARD").length,substitutions:events.filter(e=>e.event_type==="SUBSTITUTION_OUT").length,shootoutKicks:shootouts[0].state.attempts.length,eligibleT01:eligibility.T01.length,eligibleT05:eligibility.T05.length};
 for(const[key,n]of Object.entries({pendingRegistrations:37,approvedRegistrations:8,reportSnapshots:7,fieldGoals:19,yellowCards:7,redCards:1,substitutions:7,shootoutKicks:10}))equal(observedCounts[key],n,`Observed ${key}`);
 const observed={schemaVersion:1,namespace:NAMESPACE,runId:state.runId,capturedAt:new Date().toISOString(),baseDate:manifest.baseDate,source:"ACTUAL_SELECTS_AND_READ_ONLY_APIS",verified:true,
  verificationRefs:verification,counts:observedCounts,tournamentStates:observedTournaments.map(t=>({key:t.key,status:t.status,pending:t.pending,approved:t.approved})),
  final:{homeTeamKey:"T01",awayTeamKey:"T05",status:"SCHEDULED",refereeStatus:"UNASSIGNED",untouched:true,eligibleT01:17,eligibleT05:18,relativeScheduledDay:1},
  fingerprints:{manifest:digest(manifestData),identities:digest(identity),teams:digest(observedTeams),players:digest(observedPlayers),tournaments:digest(observedTournaments),sports:digest(sports),eligibility:digest(eligibility),counts:digest(observedCounts)},
  normalization:"Compares stable business keys and dates relative to run day D; excludes random database IDs, bcrypt salts, session values and wall-clock audit timestamps. Shootout eligibility/order validation comes from each actual initial verification."};
 state.verification.observedDataset=observed;await refreshDocuments(ctx);return observed;
}

function emptyProof(state){
 const safety=state.resetSafety??{},proof=safety.emptyDataProof;
 insist(safety.emptyBusinessDataVerified===true&&proof?.verified===true&&validTime(proof.at),"An actual verified empty-business-data observation is required");
 insist(Array.isArray(proof.databases)&&proof.databases.length===DATABASES.length,"All eight empty database observations required");
 equal(JSON.stringify(proof.databases.map(d=>d.database).sort()),JSON.stringify([...DATABASES].sort()),"Exact empty database scope");
 for(const database of proof.databases){const entries=Object.entries(database.tableCounts??{});insist(entries.length>0&&entries.length===database.businessTableCount,"Actual per-table counts required");insist(entries.every(([table,n])=>/^[a-z_][a-z0-9_]*$/.test(table)&&table!=="sfl_schema_migrations"&&n===0),"Every retained business table was observed empty");equal(database.businessRows,0,"Zero business rows at reset boundary");insist(Array.isArray(database.nonEmptyBusinessTables)&&database.nonEmptyBusinessTables.length===0,"No nonempty business table allowed");}
 insist(proof.redis?.database===0&&proof.redis.keys===0,"Actual Redis DB0 empty observation required");
 insist(proof.preserved?.schemas===true&&proof.preserved.migrations===true&&proof.preserved.volumes===true,"Preservation evidence for existing migrated schemas/volumes required");
 return proof;
}

/** First may be its context, saved state, or the returned observedDataset. */
async function compareCompletedRuns(first,secondCtx){
 insist(secondCtx?.state&&secondCtx.manifest,"Second live context required");const firstState=first?.state??first;
 const before=firstState?.verification?.observedDataset??(first?.source==="ACTUAL_SELECTS_AND_READ_ONLY_APIS"?first:null);
 insist(before?.verified===true&&before.namespace===NAMESPACE&&before.source==="ACTUAL_SELECTS_AND_READ_ONLY_APIS"&&validTime(before.capturedAt),"Capture first observed dataset before its data is reset; no manifest-only fallback");
 if(firstState?.verification)completedEvidence(firstState);
 insist(before.runId!==secondCtx.state.runId,"Two distinct actual run IDs required");
 const proof=emptyProof(secondCtx.state),after=await captureObservedDataset(secondCtx);
 insist(Date.parse(before.capturedAt)<Date.parse(proof.at)&&Date.parse(proof.at)<Date.parse(after.capturedAt),"First observation, second empty reset and second observation must occur in that order");
 const initial=secondCtx.state.verification.initial;
 insist(validTime(initial.startedAt)&&Date.parse(initial.startedAt)>=Date.parse(proof.at),"Second actual invariant check must follow its empty boundary");
 const order=secondCtx.state.onboarding?.order??[],stages=["ADMIN_BOOTSTRAPPED","FOUNDATION_CATALOG_CREATED","ALL_FIVE_SCHOOL_BTCS_VERIFIED","SCHOOL_ACCOUNTS_APPROVED"];
 insist(stages.every((s,i)=>order.indexOf(s)>=0&&(!i||order.indexOf(s)>order.indexOf(stages[i-1]))),"Actual second bootstrap dependency-order evidence required");
 insist(secondCtx.manifest.institutions.every(s=>secondCtx.state.onboarding.schools[s.key]?.verified===true),"All five actual school BTC setup checks required");
 const differences=Object.keys(before.fingerprints).filter(k=>before.fingerprints[k]!==after.fingerprints[k]);
 insist(!differences.length,`Observed rerun data differs in: ${differences.join(", ")}`);
 const at=new Date().toISOString(),verification=secondCtx.state.verification;
 verification.rerun={passed:true,verifiedAt:at,firstRunId:before.runId,secondRunId:after.runId,firstCapturedAt:before.capturedAt,secondCapturedAt:after.capturedAt,
  source:"TWO_ACTUAL_COMPLETED_VERIFICATIONS_PLUS_OBSERVED_DATASET_FINGERPRINTS",comparedFingerprints:Object.keys(after.fingerprints),fingerprints:after.fingerprints,counts:after.counts,tournamentStates:after.tournamentStates,final:after.final,
  firstRuntimeChecks:firstState?.verification?{demoPassed:firstState.verification.demo?.passed===true,dataUnchanged:firstState.verification.demo?.dataUnchanged===true,browserPassed:firstState.verification.demoBrowser?.passed===true,positiveDemoPassed:firstState.verification.demoPositive?.passed===true}:null,
  stableFields:["account names/emails/student IDs/roles","team names and ownership","player shirts/positions/memberships","tournament names, relative dates and states","exact counts","seven approved report snapshots and scores/events","untouched T01–T05 final and17/18 eligibility"],differences:[]};
 verification.emptyBootstrap={passed:true,verifiedAt:at,runId:after.runId,emptyObservedAt:proof.at,bootstrapVerifiedAt:initial.completedAt,
  source:"ACTUAL_EIGHT_DATABASE_TABLE_COUNTS_AND_REDIS_DBSIZE_BEFORE_SECOND_FULL_BOOTSTRAP",
  scope:"Bootstrap from empty business tables and Redis DB0 on retained, already-migrated schemas and existing volumes",brandNewVolumeTested:false,brandNewDatabaseSchemaTested:false,
  databases:proof.databases.map(d=>({database:d.database,businessTableCount:d.businessTableCount,businessRows:d.businessRows})),redis:proof.redis,preserved:proof.preserved,
  actualChecks:{initialData:true,all524Logins:true,readOnlyPermissions:true,schoolOnboardingOrder:true,finalUntouched:true,sevenApprovedHistoricalMatches:true},
  limitation:"This proves reset-to-empty business data followed by a complete bootstrap. It is not a fresh-volume or from-scratch schema migration test."};
 await refreshDocuments(secondCtx);return{rerun:verification.rerun,emptyBootstrap:verification.emptyBootstrap};
}
module.exports={captureObservedDataset,compareCompletedRuns};
