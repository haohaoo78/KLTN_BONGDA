"use strict";
// Read-only official524 verification. Only normal Auth login/session bookkeeping
// is written. Permission probes never submit a mutation or advance Demo time.
const {DATABASES,physicalDatabase}=require("../data-mode/targets.cjs");
function check(value,label){if(!value)throw Error(`[official524/verify] ${label}`);}
function equal(actual,expected,label){check(actual===expected,`${label}: expected ${expected}, observed ${actual}`);}
function same(actual,expected,label){equal(JSON.stringify([...actual].sort()),JSON.stringify([...expected].sort()),label);}
const unique=(values,label)=>equal(new Set(values).size,values.length,label);
const by=(rows,key="id")=>new Map(rows.map(row=>[row[key],row]));
const {postgresDateOnly:day,hoChiMinhDate}=require("./calendar.cjs");
function checkVerifierDependencies() {
  const shared = require("../../packages/shared/dist");
  if (![shared.validateMatchOperationRules, shared.projectMatchPlayers].every(fn => typeof fn === "function")) {
    throw new Error("The compiled shared rules required by the Demo verifier are missing");
  }
  return shared;
}
const ids=snapshot=>{check(Array.isArray(snapshot),"Roster snapshot must be an array");return snapshot.map(p=>p.playerId??p.player_id);};
const rows=async(c,d,q,p=[])=>(await c.sql(d,q,p)).rows;
async function load(c,specs){const result=await Promise.allSettled(specs.map(([d,q,p])=>rows(c,d,q,p)));return result.map((r,i)=>{if(r.status==="rejected")throw Error(`[official524/verify] Database read ${specs[i][0]} failed: ${r.reason.code??r.reason.message}`);return r.value;});}
function account(c,key){const a=c.state.accounts[key]??c.manifest.accounts.find(x=>x.key===key);check(a,`Missing account ${key}`);return a;}
function player(c,key){const p=Object.values(c.state.teams).flatMap(t=>t.players??[]).find(p=>p.accountKey===key);check(p,`Missing player ${key}`);return p;}
function tourId(c,key){const id=c.state.tournaments[key]?.id;check(id,`Missing tournament ${key}`);return id;}
function eventView(e){return{id:e.id,teamId:e.team_id,playerId:e.player_id,eventType:e.event_type,phase:e.phase,periodElapsedSeconds:e.period_elapsed_seconds,
 minute:e.minute,eventSequence:String(e.logical_sequence??e.event_sequence),createdAt:new Date(e.created_at).toISOString(),substitutionId:e.substitution_id,relatedPlayerId:e.related_player_id,opportunityId:e.opportunity_id,voidedAt:e.voided_at};}
async function step(c,s,label,task){try{await task();s.checks.push({label,passed:true});await c.save();}catch(error){s.checks.push({label,passed:false});s.error=error.message;s.passed=false;await c.save();throw error;}}

async function verifyInitialData(c,{includeApi=true}={}){
 const shared=checkVerifierDependencies();
 c.state.verification??={};const summary=c.state.verification.initial={passed:false,startedAt:new Date().toISOString(),checks:[],counts:{},tournaments:[],limitations:["Gmail ownership and SMTP delivery are not inferred from verified seed fixtures.","Read-only API/data verification does not certify every UI action or production readiness."]};
 const counts=summary.counts,manifest=c.manifest;equal(manifest.namespace,"sanco-official-demo-v2","Official manifest namespace");
 const inventory=await load(c,DATABASES.map(d=>[d,"SELECT current_database() AS name,count(*)::int AS tables FROM information_schema.tables WHERE table_schema='public'"]));
 summary.databases=inventory.map((r,i)=>{equal(r[0].name,physicalDatabase(DATABASES[i],"demo"),"Exact runtime database");check(r[0].tables>0,"Database schema is present");return r[0];});
 const [users,schools,teams,players,applications,clubs,memberships]=await load(c,[
  ["sfl_user",`SELECT u.id,u.email,u.full_name,u.student_id,u.institution_id,u.is_active,u.email_verified,u.account_status,u.created_at,p.profile_data,
   left(u.password_hash,7) IN ('$2a$10$','$2b$10$','$2y$10$') AS password_ok,ARRAY(SELECT role FROM user_roles WHERE user_id=u.id ORDER BY role) AS roles
   FROM users u LEFT JOIN account_profiles p ON p.user_id=u.id ORDER BY u.id`],
  ["sfl_team","SELECT id,name,code,status,is_active,created_at,updated_at FROM institutions"],
  ["sfl_team","SELECT id,name,institution_id,captain_id,is_active,max_players FROM teams"],
  ["sfl_team","SELECT id,user_id,team_id,full_name,student_id,birth_date,contact_email,evidence_url,jersey_number,position,left_at FROM players"],
  ["sfl_user","SELECT id,user_id,institution_id,requested_role,status,reviewed_by,reviewed_at,created_at FROM role_applications"],
  ["sfl_team","SELECT id,applicant_id,institution_id,status,reviewed_by,reviewed_at,approved_team_id FROM club_requests"],
  ["sfl_team","SELECT team_id,user_id,status,responded_at FROM player_requests"]]);
 const userById=by(users),teamById=by(teams),playerById=by(players),schoolById=by(schools);
 await step(c,summary,"Exact accounts, five school BTCs and real school-role approvals",async()=>{
  equal(users.length,524,"Accounts");same(users.map(u=>u.id),manifest.accounts.map(a=>a.id),"Exact account IDs");unique(users.map(u=>u.email),"Unique emails");
  for(const role of["ADMIN","BTC","TEAM_CAPTAIN","PLAYER","REFEREE"])counts[role]=users.filter(u=>u.roles.includes(role)).length;
  for(const[role,n]of Object.entries({ADMIN:1,BTC:5,TEAM_CAPTAIN:24,PLAYER:480,REFEREE:12}))equal(counts[role],n,`Role ${role}`);
  counts.viewerOnly=users.filter(u=>u.roles.length===1&&u.roles[0]==="VIEWER").length;equal(counts.viewerOnly,2,"Viewer-only accounts");
  equal(users.filter(u=>u.roles.includes("PLAYER")&&u.roles.includes("TEAM_CAPTAIN")).length,0,"Separate Captain accounts");
  for(const a of manifest.accounts){const u=userById.get(a.id);equal(u.email,a.email,`Email ${a.key}`);equal(u.full_name,a.fullName,`Name ${a.key}`);equal(u.student_id,a.studentId,`Student ID ${a.key}`);
   check(u.password_ok&&u.is_active&&u.email_verified&&u.account_status==="ACTIVE",`Active bcrypt account ${a.key}`);same(u.roles,a.roles,`Exact roles ${a.key}`);
   equal(u.institution_id,a.institutionKey?c.state.institutions[a.institutionKey].id:null,`School ${a.key}`);check(u.profile_data?.birthDate&&u.profile_data?.faculty,`Complete profile ${a.key}`);}
  equal(schools.length,manifest.foundationInstitutions.length,"Foundation catalog");equal(schools.length,10,"Foundation schools");
  same(schools.map(s=>s.code),manifest.foundationInstitutions.map(s=>s.code),"Exact foundation catalog codes");
  equal(schools.filter(s=>s.status==="ACTIVE"&&s.is_active).length,5,"Active used schools");
  for(const def of manifest.foundationInstitutions){const s=schools.find(s=>s.code===def.code);equal(s.id,c.state.institutions[def.key].id,`School identity ${def.key}`);equal(s.status,def.usedInDataset?"ACTIVE":"DRAFT",`School status ${def.key}`);equal(s.is_active,def.usedInDataset,`School active ${def.key}`);
   equal(users.filter(u=>u.institution_id===s.id&&u.roles.includes("BTC")).length,def.usedInDataset?1:0,`BTC per school ${def.key}`);}
  const btcLatest=Math.max(...users.filter(u=>u.roles.includes("BTC")).map(u=>new Date(u.created_at).getTime()));
  const schoolAccounts=manifest.accounts.filter(a=>a.roles.includes("PLAYER")||a.roles.includes("TEAM_CAPTAIN"));equal(applications.length,504,"Approved school-role applications");
  for(const a of schoolAccounts){const app=applications.find(x=>x.user_id===a.id&&x.requested_role===(a.roles.includes("PLAYER")?"PLAYER":"TEAM_CAPTAIN"));const s=c.state.institutions[a.institutionKey];
   check(app?.status==="APPROVED"&&app.reviewed_at&&app.reviewed_by===account(c,s.btcKeys[0]).id&&app.institution_id===s.id,`Actual school BTC approval ${a.key}`);
   check(new Date(userById.get(a.id).created_at).getTime()>=btcLatest,`All five BTC accounts precede member creation ${a.key}`);}
  const order=c.state.onboarding?.order??[],required=["ADMIN_BOOTSTRAPPED","FOUNDATION_CATALOG_CREATED","ALL_FIVE_SCHOOL_BTCS_VERIFIED","SCHOOL_ACCOUNTS_APPROVED"];
  check(required.every((x,i)=>order.indexOf(x)>=0&&(i===0||order.indexOf(x)>order.indexOf(required[i-1]))),"Recorded onboarding dependency order");
  for(const s of manifest.institutions)check(c.state.onboarding.schools[s.key]?.verified&&c.state.onboarding.schools[s.key].btcUserId===account(c,s.btcKeys[0]).id,`Verified school onboarding ${s.key}`);
  counts.accounts=524;counts.foundationInstitutions=schools.length;counts.activeInstitutions=5;
 });
 await step(c,summary,"24 approved clubs, 480 active members and exact positions",async()=>{
  equal(teams.length,24,"Teams");equal(players.length,480,"Players");same(teams.map(t=>t.id),manifest.teams.map(t=>c.state.teams[t.key].id),"Exact team IDs");unique(players.map(p=>p.user_id),"One club membership per player identity");unique(players.map(p=>p.student_id),"Unique student IDs");
  equal(clubs.length,24,"Approved club applications");equal(memberships.filter(m=>m.status==="APPROVED").length,480,"Approved membership requests");
  const expected={GK:48,DEF:144,MID:168,FWD:120};for(const[position,n]of Object.entries(expected))equal(players.filter(p=>p.position===position).length,n,`Position ${position}`);
  for(const def of manifest.teams){const t=teamById.get(c.state.teams[def.key].id),school=c.state.institutions[def.institutionKey],captain=account(c,def.captainKey),member=players.filter(p=>p.team_id===t.id);
   equal(t.name,def.name,`Team name ${def.key}`);equal(t.institution_id,school.id,`Team school ${def.key}`);equal(t.captain_id,captain.id,`Captain ${def.key}`);check(t.is_active&&t.max_players===20,`Active complete team ${def.key}`);equal(member.length,20,`20 members ${def.key}`);same(member.map(p=>p.jersey_number),Array.from({length:20},(_,i)=>i+1),`Shirts ${def.key}`);
   check(clubs.some(r=>r.approved_team_id===t.id&&r.applicant_id===captain.id&&r.institution_id===school.id&&r.status==="APPROVED"&&r.reviewed_by===account(c,school.btcKeys[0]).id&&r.reviewed_at),`Real club approval ${def.key}`);
   for(const p of member){const u=userById.get(p.user_id);check(u?.roles.includes("PLAYER")&&u.institution_id===school.id&&!p.left_at&&p.user_id!==captain.id,`Membership ownership ${p.id}`);
    equal(p.full_name,u.full_name,"Player name");equal(p.student_id,u.student_id,"Player student ID");equal(p.contact_email,u.email,"Player email");check(p.birth_date&&p.evidence_url,"Complete player profile");
    equal(p.position,p.jersey_number<=2?"GK":p.jersey_number<=8?"DEF":p.jersey_number<=15?"MID":"FWD","Shirt position");
    check(memberships.some(r=>r.team_id===t.id&&r.user_id===p.user_id&&r.status==="APPROVED"&&r.responded_at),"Actual approved membership record");}}
  counts.teams=24;counts.players=480;counts.activeMembers=480;counts.positionTotals=expected;
 });
 const [tournaments,rules,supplements,registrations,rosters,invitations,reservations,claims,approved,history,locks,draws,drawGroups]=await load(c,[
  ["sfl_tournament","SELECT id,name,created_by,scope,football_format,competition_format,status,start_date::text AS start_date,end_date::text AS end_date,organizing_institution_id,min_players,max_players_per_team,min_teams,max_teams,default_max_teams_per_institution FROM tournaments"],
  ["sfl_tournament","SELECT * FROM tournament_rules"],["sfl_tournament","SELECT id,tournament_id,status,rules,published_at,base_regulation_version FROM regulation_operation_rules"],
  ["sfl_team","SELECT id,team_id,tournament_id,institution_id,status,approved_by,approved_at,submitted_at,submission_sequence,submitted_roster,locked_at FROM team_registrations"],
  ["sfl_team","SELECT team_id,tournament_id,player_id,lineup_role,is_goalkeeper,jersey_number_snapshot,position_snapshot,is_verified,review_status FROM rosters"],
  ["sfl_team","SELECT id,team_id,tournament_id,player_id,player_user_id,status,responded_at,lineup_role,is_goalkeeper,position_snapshot FROM tournament_player_invitations"],
  ["sfl_tournament","SELECT registration_id,tournament_id,team_id,status,persisted_in_organization,roster_player_ids FROM tournament_registration_reservations"],
  ["sfl_tournament","SELECT invitation_id,tournament_id,team_id,player_id,state FROM tournament_player_participation_claims"],
  ["sfl_tournament","SELECT registration_id,tournament_id,player_id FROM tournament_player_participation_reservations"],
  ["sfl_team","SELECT registration_id,action,version,roster_snapshot FROM team_registration_versions"],
  ["sfl_tournament","SELECT tournament_id,version,roster_data FROM tournament_roster_lock_snapshots"],
  ["sfl_tournament","SELECT id,tournament_id,status,method,config FROM tournament_draw_versions"],
  ["sfl_tournament","SELECT id,draw_version_id FROM tournament_draw_groups"]]);
 const tournamentById=by(tournaments),regById=by(registrations),invById=by(invitations),reservationById=by(reservations,"registration_id"),claimById=by(claims,"invitation_id"),test04=tourId(c,"TEST04");
 await step(c,summary,"Four IUH tournaments and 45 complete consented registrations",async()=>{
  equal(tournaments.length,4,"Tournaments");same(tournaments.map(t=>t.id),manifest.tournaments.map(t=>tourId(c,t.key)),"Exact tournament IDs");equal(new Set(tournaments.map(t=>t.created_by)).size,1,"Only one organizing BTC");
  equal(registrations.length,45,"Registrations");equal(registrations.filter(r=>r.status==="PENDING").length,37,"Pending registrations");equal(registrations.filter(r=>r.status==="APPROVED").length,8,"Approved registrations");
  equal(rosters.length,810,"Tournament roster rows");equal(invitations.length,810,"Tournament invitations");equal(invitations.filter(i=>i.status==="ACCEPTED"&&i.responded_at).length,810,"Accepted invitations");equal(reservations.length,45,"Synchronized team reservations");equal(claims.filter(x=>x.state==="ACTIVE").length,810,"Active participation claims");equal(claims.length,810,"No extra participation claims");equal(approved.length,144,"Approved player reservations");
  unique(rosters.map(r=>`${r.tournament_id}:${r.player_id}`),"No player belongs to multiple teams in one tournament");
  for(const def of manifest.tournaments){const tid=tourId(c,def.key),t=tournamentById.get(tid),rr=rules.find(r=>r.tournament_id===tid),sv=supplements.filter(v=>v.tournament_id===tid),regs=registrations.filter(r=>r.tournament_id===tid),roster=rosters.filter(r=>r.tournament_id===tid);
   equal(t.name,def.name,`Tournament ${def.key}`);equal(t.created_by,account(c,"btc").id,`IUH ownership ${def.key}`);equal(t.organizing_institution_id,c.state.institutions.IUH.id,`Organizing school ${def.key}`);equal(t.scope,def.scope,`Scope ${def.key}`);equal(t.football_format,7,`7-player format ${def.key}`);equal(t.competition_format,def.format,`Competition format ${def.key}`);
   equal(t.min_players,14,"Minimum tournament roster14");equal(t.max_players_per_team,20,"Maximum tournament roster20");equal(t.min_teams,def.minTeams,"Minimum tournament teams");equal(t.max_teams,def.maxTeams,"Maximum tournament teams");equal(t.default_max_teams_per_institution,def.scope==="INTER_SCHOOL"?4:null,"Per-school team limit");
   equal(day(t.start_date),def.startDate,`Start ${def.key}`);equal(day(t.end_date),def.endDate,`End ${def.key}`);equal(t.status,def.key==="TEST04"?"IN_PROGRESS":"OPEN_REGISTRATION",`Initial stage ${def.key}`);
   check(rr?.published_version>=1&&rr.published_at,`Published base rules ${def.key}`);equal(rr.match_duration_minutes,50,"50 minutes regulation");equal(rr.minimum_rest_minutes,1440,"24-hour minimum rest");equal(rr.planned_pitch_count,4,"Four planned pitches");equal(rr.round_robin_legs,def.roundRobinLegs??1,"Regulation legs");equal(rr.competition_config.thirdPlaceMatch,def.thirdPlaceMatch,"Bronze regulation");
   equal(sv.length,1,`One operation supplement ${def.key}`);check(sv[0].status==="PUBLISHED"&&sv[0].published_at,"Published operation supplement");const normalized=shared.validateMatchOperationRules(sv[0].rules,7);equal(normalized.errors.length,0,"Valid canonical VFF7 rules");equal(sv[0].rules.values.periodMinutes,25,"25-minute halves");equal(sv[0].rules.values.halfTimeMinutes,10,"10-minute interval");equal(sv[0].rules.values.complaintAnchor,"ACTUAL_ENDED_AT","Explicit complaint anchor");equal(rr.complaint_window_hours,24,"Complaint window");
   equal(sv[0].base_regulation_version,rr.published_version,`Supplement/base match ${def.key}`);
   for(const [key,value]of Object.entries(require('./competition.cjs').operationRules().values))equal(sv[0].rules.values[key],value,`Complete declared rule ${def.key}: ${key}`);
   equal(regs.length,def.teamKeys.length,`Registration count ${def.key}`);equal(roster.length,def.teamKeys.length*18,`Roster count ${def.key}`);same(regs.map(r=>r.team_id),def.teamKeys.map(k=>c.state.teams[k].id),`Exact team allocation ${def.key}`);
   check(regs.every(r=>r.status===(def.key==="TEST04"?"APPROVED":"PENDING")),`Registration stage ${def.key}`);
   for(const r of regs){const team=teamById.get(r.team_id),defTeam=manifest.teams.find(x=>c.state.teams[x.key].id===team.id),entries=rosters.filter(x=>x.team_id===r.team_id&&x.tournament_id===tid),reserve=reservationById.get(r.id);
    check(team&&tournamentById.has(r.tournament_id)&&schoolById.has(r.institution_id)&&r.institution_id===team.institution_id,"Registration cross-domain ownership");check(r.submitted_at&&Number(r.submission_sequence)>0,"Actual FIFO submission");
    check(reserve?.persisted_in_organization&&reserve.status===r.status&&reserve.team_id===team.id&&reserve.tournament_id===tid,"Reservation synchronization");
    equal(entries.length,18,"18 registered players");same(ids(r.submitted_roster),entries.map(e=>e.player_id),"Submitted roster snapshot");same(reserve.roster_player_ids,entries.map(e=>e.player_id),"Reserved roster snapshot");same(entries.map(e=>e.player_id),defTeam.rosterKeys.map(k=>player(c,k).id),"Exact roster excludes07 and15");
    equal(entries.filter(e=>e.position_snapshot==="GK").length,2,"Two natural roster goalkeepers");equal(entries.filter(e=>e.is_goalkeeper).length,1,"One flagged on-field goalkeeper");equal(entries.filter(e=>e.lineup_role==="STARTER").length,7,"Seven registration starters");check(entries.filter(e=>e.is_goalkeeper).every(e=>e.lineup_role==="STARTER"),"Goalkeeper flag is starter-only");
    unique(entries.map(e=>e.jersey_number_snapshot),"Unique roster shirts");check(history.some(h=>h.registration_id===r.id&&h.action==="SUBMITTED"&&ids(h.roster_snapshot).length===18),"Submitted version history");
    if(r.status==="APPROVED"){check(r.approved_by===account(c,"btc").id&&r.approved_at,"Real BTC approval");check(history.some(h=>h.registration_id===r.id&&h.action==="APPROVED"),"Approval history");}
    for(const e of entries){const p=playerById.get(e.player_id),inv=invitations.find(i=>i.team_id===team.id&&i.tournament_id===tid&&i.player_id===p?.id),claim=inv&&claimById.get(inv.id);check(p&&!p.left_at&&p.team_id===team.id,"Active roster player");check(inv?.status==="ACCEPTED"&&inv.responded_at&&inv.player_user_id===p.user_id,"Player's accepted invitation");check(claim?.state==="ACTIVE"&&claim.player_id===p.id&&claim.team_id===team.id&&claim.tournament_id===tid,"Consent participation claim");}
   }
   if(def.scope==="SINGLE_INSTITUTION")check(regs.every(r=>r.institution_id===c.state.institutions.IUH.id),"IUH-only registrations");else check(new Set(regs.map(r=>r.institution_id)).size>1,"Inter-school registrations");
   summary.tournaments.push({key:def.key,id:tid,status:t.status,registrations:regs.length,pending:regs.filter(r=>r.status==="PENDING").length,approved:regs.filter(r=>r.status==="APPROVED").length,roster:roster.length,ownerKey:"btc"});
  }
  for(const claim of claims){const i=invById.get(claim.invitation_id);check(i&&i.player_id===claim.player_id&&i.team_id===claim.team_id&&i.tournament_id===claim.tournament_id,"No orphan consent claims");}
  for(const r of approved)check(regById.get(r.registration_id)?.status==="APPROVED"&&r.tournament_id===test04&&playerById.has(r.player_id),"No orphan approved player reservations");
  equal(locks.length,1,"Only TEST04 roster lock");equal(locks[0].tournament_id,test04,"Locked tournament");equal(locks[0].roster_data.length,8,"Eight locked teams");equal(draws.length,1,"Only TEST04 draw");check(draws[0].tournament_id===test04&&draws[0].status==="PUBLISHED"&&draws[0].method==="MANUAL","Official manual historical bracket");equal(draws[0].config?.fixtureRegulationSnapshot?.operationRulesSnapshot?.id,supplements.find(v=>v.tournament_id===test04).id,"Published draw pins its initial supplement");equal(drawGroups.length,1,"One official KO allocation branch");equal(drawGroups[0].draw_version_id,draws[0].id,"Draw branch ownership");
  const dates=tournaments.map(t=>({start:day(t.start_date),end:day(t.end_date)})).sort((a,b)=>a.start.localeCompare(b.start));check(dates.every((t,i)=>!i||dates[i-1].end<t.start),"Four non-overlapping tournament dates");
  Object.assign(counts,{tournaments:4,registrations:45,pendingRegistrations:37,approvedRegistrations:8,roster:810,acceptedInvitations:810,publishedDrawBranches:1});
 });
 const [matches,slots,results,reports,reviews,lineups,squads,checks,events,eventHistory,clocks,clockHistory,bindings,shootouts,shootHistory,schedules,venues,crew,publications,drafts,draftSlots,refTeam,cards,bans,notifications,refresh,mail]=await load(c,[
  ["sfl_match","SELECT * FROM matches"],["sfl_match","SELECT * FROM match_bracket_slots"],["sfl_match","SELECT * FROM match_results"],["sfl_match","SELECT * FROM match_reports"],["sfl_match","SELECT report_id,status,reviewed_by FROM match_report_reviews"],
  ["sfl_match","SELECT * FROM lineups"],["sfl_match","SELECT * FROM match_squads"],["sfl_match","SELECT * FROM match_player_field_checks"],["sfl_match","SELECT * FROM match_events ORDER BY COALESCE(logical_sequence,event_sequence)"],["sfl_match","SELECT event_id,match_id,action FROM match_event_history"],
  ["sfl_match","SELECT * FROM match_clock_states"],["sfl_match","SELECT match_id,action,actor_id,version FROM match_clock_action_history"],["sfl_match","SELECT * FROM match_operation_rule_bindings"],["sfl_match","SELECT * FROM match_shootouts"],["sfl_match","SELECT match_id,action FROM match_shootout_history"],
  ["sfl_scheduling","SELECT * FROM schedules"],["sfl_scheduling","SELECT id,name,is_active FROM venues"],["sfl_scheduling","SELECT * FROM schedule_referee_assignments WHERE is_active=TRUE"],["sfl_scheduling","SELECT * FROM schedule_referee_publications"],["sfl_scheduling","SELECT schedule_id FROM schedule_referee_drafts"],["sfl_scheduling","SELECT schedule_id,referee_id FROM schedule_referee_draft_slots"],["sfl_scheduling","SELECT tournament_id FROM tournament_referee_team"],
  ["sfl_discipline","SELECT * FROM cards"],["sfl_discipline","SELECT * FROM suspensions"],["sfl_notification","SELECT user_id FROM notifications"],["sfl_auth","SELECT user_id FROM refresh_tokens"],
  ["sfl_notification",`SELECT 'account' AS source,status FROM email_delivery_logs UNION ALL SELECT 'referee_access',status FROM referee_access_email_deliveries UNION ALL SELECT 'referee_assignment',status FROM referee_assignment_email_deliveries`]]);
 const finalId=c.state.finalMatchId??c.state.finalMatch?.matchId??c.state.manualRefereeMatchId,matchById=by(matches),final=matchById.get(finalId),scheduleByMatch=by(schedules,"match_id"),activeEvents=events.filter(e=>!e.voided_at);
 await step(c,summary,"Eight canonical fixtures, seven real approved match lifecycles and untouched final",async()=>{
  equal(matches.length,8,"Fixtures");equal(matches.filter(m=>m.status==="VERIFIED").length,7,"Verified completed matches");equal(results.length,7,"Results");equal(reports.length,7,"Reports");equal(reviews.length,7,"BTC reviews");equal(lineups.length,252,"Seven 36-player match sheets");equal(squads.length,14,"Two squads per completed match");equal(checks.length,252,"All lineup field checks");equal(activeEvents.length,41,"Canonical active events");equal(events.length,41,"No seeded voided events");equal(shootouts.length,1,"One real shootout");equal(shootHistory.filter(x=>x.action==="KICK").length,10,"Ten individual kicks");equal(shootHistory.filter(x=>x.action==="SETUP").length,1,"Audited shootout setup");
  equal(activeEvents.filter(e=>["GOAL","PENALTY_GOAL","OWN_GOAL"].includes(e.event_type)).length,19,"19 field goals");equal(activeEvents.filter(e=>e.event_type==="YELLOW_CARD").length,7,"Seven yellow events");equal(activeEvents.filter(e=>e.event_type==="RED_CARD").length,1,"One red event");equal(activeEvents.filter(e=>e.event_type==="SUBSTITUTION_OUT").length,7,"Seven substitutions");equal(activeEvents.filter(e=>e.event_type==="SUBSTITUTION_IN").length,7,"Seven paired entries");
  equal(schedules.length,8,"Schedules");equal(venues.length,4,"IUH venues");equal(crew.length,7,"Seven active referee slots");equal(publications.length,7,"Seven immutable publications");equal(refTeam.length,12,"Twelve available tournament referees");equal(bindings.length,8,"Eight official rule bindings");
  check(final&&final.tournament_id===test04&&final.status==="SCHEDULED","Exactly scheduled final");equal(final.home_team_id,c.state.teams.T01.id,"Final home T01");equal(final.away_team_id,c.state.teams.T05.id,"Final away T05");check(new Date(final.match_date).getTime()>Date.now(),"Final is still in the future");equal(hoChiMinhDate(final.match_date),manifest.tournaments.find(t=>t.key==="TEST04").finalDate,"Final D+1");
  const finalSlot=slots.find(s=>s.match_id===finalId);check(finalSlot&&!finalSlot.winner_team_id,"No current champion");
  const scoreByPair=new Map([["T01:T02",[3,1]],["T03:T04",[2,0]],["T05:T06",[1,1]],["T07:T08",[2,1]],["T01:T03",[2,1]],["T05:T07",[3,0]],["T03:T07",[2,0]]]);
  const keyByTeam=new Map(manifest.teams.map(t=>[c.state.teams[t.key].id,t.key]));
  for(const m of matches){check(m.tournament_id===test04&&m.draw_version_id===draws[0].id,"No fixtures in pending tournaments");const sc=scheduleByMatch.get(m.id);check(sc?.status==="PUBLISHED"&&sc.tournament_id===test04&&venues.some(v=>v.id===sc.venue_id&&v.is_active),"Published schedule and actual venue");
   if(m.id===finalId)continue;const expected=scoreByPair.get(`${keyByTeam.get(m.home_team_id)}:${keyByTeam.get(m.away_team_id)}`);check(expected,"Exact requested pairing");const r=results.find(r=>r.match_id===m.id),p=reports.find(p=>p.match_id===m.id),clock=clocks.find(x=>x.match_id===m.id),ev=activeEvents.filter(e=>e.match_id===m.id),sheet=lineups.filter(l=>l.match_id===m.id),pub=publications.find(p=>p.schedule_id===sc.id),official=crew.find(a=>a.schedule_id===sc.id);
   check(r?.status==="APPROVED"&&r.result_origin==="FIELD"&&r.score_source==="EVENTS_V1","Official result comes from field events");equal(r.home_score,expected[0],"Home score");equal(r.away_score,expected[1],"Away score");check(r.home_extra_time_score===null&&r.away_extra_time_score===null,"No extra time");
   check(p?.status==="APPROVED"&&p.requires_organizer_review&&p.verified_by===account(c,"btc").id&&p.verified_at,"Actual BTC report approval");equal(p.submission_snapshots.length,1,"Immutable submission snapshot");check(reviews.some(x=>x.report_id===p.id&&x.status==="APPROVED"&&x.reviewed_by===account(c,"btc").id),"BTC review history");
   const snapshot=p.submission_snapshots[0];equal(snapshot.result.homeScore,r.home_score,"Snapshot home result");equal(snapshot.result.awayScore,r.away_score,"Snapshot away result");equal(snapshot.lineups.length,36,"Snapshot player sheet");equal(snapshot.events.length,ev.length,"Snapshot canonical event count");check(snapshot.context?.crew?.length&&snapshot.context?.operationRules&&snapshot.periods.length>=5&&snapshot.clock.phase==="ENDED","Frozen context, periods and ended clock");
   check(clock?.phase==="ENDED"&&!clock.is_running&&clock.actual_started_at&&clock.actual_ended_at&&clock.timing_model_version===1,"Authentic clock lifecycle");check(clockHistory.filter(h=>h.match_id===m.id).some(h=>h.action==="START_MATCH")&&clockHistory.filter(h=>h.match_id===m.id).some(h=>h.action==="END_PERIOD"),"Clock history exists");
   check(pub&&!pub.voided_at&&pub.slots.length===1&&official?.is_final_authority&&pub.slots[0].refereeId===official.referee_id,"Published referee authority");equal(p.referee_id,official.referee_id,"Report assigned referee");
   const matchPlayers=sheet.map(l=>({playerId:l.player_id,teamId:l.team_id,isStarting:l.is_starting,position:l.position}));shared.projectMatchPlayers(matchPlayers,ev.map(eventView),supplements.find(s=>s.tournament_id===test04).rules.values);
   for(const teamId of[m.home_team_id,m.away_team_id]){const ls=sheet.filter(l=>l.team_id===teamId),sq=squads.find(s=>s.match_id===m.id&&s.team_id===teamId);equal(ls.length,18,"18 match-sheet entries");equal(ls.filter(l=>l.is_starting).length,7,"Seven match starters");check(ls.every(l=>l.confirmed_at&&rosters.some(r=>r.player_id===l.player_id&&r.team_id===teamId&&r.tournament_id===test04)),"Confirmed registered match players");check(sq?.status==="SUBMITTED"&&sq.submitted_at&&sq.reviewed_at&&sq.reviewed_by===official.referee_id,"Captain submission and referee squad review");check(ls.every(l=>checks.some(f=>f.match_id===m.id&&f.team_id===teamId&&f.player_id===l.player_id&&f.status==="PRESENT_VALID"&&f.checked_by===official.referee_id)),"Real field checks");}
   check(ev.every(e=>e.phase&&e.operation_id&&eventHistory.some(h=>h.event_id===e.id&&h.match_id===m.id&&h.action==="CREATED")),"Canonical event provenance");
   check(new Date(clock.actual_ended_at).getTime()+24*3600000<Date.now(),"Declared complaint window closed");
   if(expected[0]===expected[1]){equal(r.home_penalty_score,4,"Shootout4");equal(r.away_penalty_score,3,"Shootout3");equal(shootouts[0].match_id,m.id,"Shootout source");equal(shootouts[0].state.attempts.length,10,"Persistent kick sequence");}else check(r.home_penalty_score===null&&r.away_penalty_score===null,"No invented penalties");
  }
  const expectedRefs=manifest.refereeKeys.slice(0,7).map(k=>account(c,k).id);same(crew.map(a=>a.referee_id),expectedRefs,"Referee01 through07 once each");
  const bronze=slots.find(s=>s.slot_type==="THIRD_PLACE");equal(bronze.winner_team_id,c.state.teams.T03.id,"T03 third place");
  const finalSchedule=scheduleByMatch.get(finalId);check(!crew.some(a=>a.schedule_id===finalSchedule.id)&&!publications.some(p=>p.schedule_id===finalSchedule.id)&&!drafts.some(d=>d.schedule_id===finalSchedule.id)&&!draftSlots.some(d=>d.schedule_id===finalSchedule.id),"Final has no referee management rows");
  for(const[name,data]of Object.entries({results,reports,lineups,squads,checks,events,eventHistory,clockHistory,shootouts,shootHistory}))equal(data.filter(x=>x.match_id===finalId).length,0,`Untouched final ${name}`);
  check(!clocks.some(x=>x.match_id===finalId&&!(x.phase==="NOT_STARTED"&&x.version===0&&!x.actual_started_at&&!x.actual_ended_at)),"Final clock not started");
  const red=activeEvents.find(e=>e.event_type==="RED_CARD"),redPlayer=player(c,"t01.player08");equal(red.player_id,redPlayer.id,"Requested red-card player");const redMatch=matchById.get(red.match_id);equal(redMatch.home_team_id,c.state.teams.T01.id,"Red semifinal home");equal(redMatch.away_team_id,c.state.teams.T03.id,"Red semifinal opponent");
  const before=activeEvents.filter(e=>e.match_id===red.match_id&&Number(e.logical_sequence??e.event_sequence)<Number(red.logical_sequence??red.event_sequence));const onField=shared.projectMatchPlayers(lineups.filter(l=>l.match_id===red.match_id).map(l=>({playerId:l.player_id,teamId:l.team_id,isStarting:l.is_starting})),before.map(eventView),supplements.find(s=>s.tournament_id===test04).rules.values);check(onField.onField.has(redPlayer.id),"Player08 was on the field before direct red");
  check(cards.length===8&&cards.every(card=>activeEvents.some(e=>e.id===card.source_event_id&&e.match_id===card.match_id&&e.player_id===card.player_id&&!card.voided_at)),"Cards projected from canonical events");
  const ban=bans.find(b=>b.player_id===redPlayer.id&&b.match_id===red.match_id&&b.type==="RED_CARD");check(ban?.is_active&&ban.matches_suspended===1&&ban.projection_key&&ban.served_match_ids.length===0,"Unserved automatic one-match red ban");
  Object.assign(counts,{fixtures:8,completedMatches:7,reports:7,reportSnapshots:7,fieldGoals:19,yellowCards:7,redCards:1,substitutions:7,canonicalEvents:41,shootoutKicks:10,finalUnassigned:1});
  summary.final={matchId:finalId,status:"SCHEDULED",homeTeamKey:"T01",awayTeamKey:"T05",suspendedPlayerKey:"t01.player08",suspendedPlayerId:redPlayer.id,refereeStatus:"UNASSIGNED"};
  if(!includeApi)return;
  const personal=await c.api("t01.player08","GET",`/players/${redPlayer.id}/tournaments/${test04}/suspension?matchId=${finalId}`);equal(personal.isSuspended,true,"Actual service declares final suspension");equal(personal.status,"SUSPENDED","Actual personal eligibility");
  const statisticsResponse=await c.api("btc","GET",`/tournaments/${test04}/statistics`),stats=statisticsResponse.statistics;check(stats&&typeof stats==="object","Statistics controller returns {statistics}");equal(stats.officialMatchCount,7,"Official statistics count");equal(stats.fieldGoals,19,"Official statistics goals");equal(stats.goalReconciliationMatchIds.length,0,"Goal reconciliation");equal(stats.appearanceUnknownMatchIds.length,0,"Actual appearance evidence");
  const op=await c.api("btc","GET",`/tournaments/${test04}/operations/summary`);equal(op.championTeamId,null,"No champion");equal(op.canComplete,false,"Tournament not complete");equal(op.stats.official,7,"Seven official operations results");check(!op.blockers.some(b=>b.code==="COMPLAINT_WINDOW_OPEN"),"No open historical complaint window");
  summary.final.eligiblePlayers={};
  for(const key of["T01","T05"]){const view=await c.api("btc","GET",`/matches/${finalId}/squads/${c.state.teams[key].id}`),eligible=view.roster.players.filter(p=>p.eligible);
   equal(eligible.length,key==="T01"?17:18,`Actual eligible final players ${key}`);equal(view.squad.entries.length,0,"Eligibility read does not create a final sheet");
   summary.final.eligiblePlayers[key]=eligible.map(p=>{const member=c.state.teams[key].players.find(x=>x.id===p.id);check(member,"Canonical roster belongs to manifest member");return{accountKey:member.accountKey,jerseyNumber:member.jerseyNumber,playerId:p.id};});}
 });
 await step(c,summary,"All eight databases have no orphan identities, pending discipline or stale sports scope",async()=>{
  check(notifications.every(n=>userById.has(n.user_id)),"Notification account ownership");check(refresh.every(r=>userById.has(r.user_id)),"Auth session account ownership");check(mail.every(m=>m.status!=="SENT"),"No SMTP mail sent to seeded Gmail identifiers");
  const [pending,empty,immutable]=await load(c,[
   ["sfl_match","SELECT id FROM match_event_discipline_outbox WHERE processed_at IS NULL"],
   ["sfl_match",`SELECT 'incident' AS kind,id FROM match_administrative_cases UNION ALL SELECT 'correction',id FROM match_result_correction_requests UNION ALL SELECT 'pause',id FROM match_pause_requests UNION ALL SELECT 'conflict',id FROM competition_projection_conflicts WHERE resolved_at IS NULL`],
   ["sfl_match",`SELECT tgname FROM pg_trigger WHERE NOT tgisinternal AND tgname IN ('protect_match_report_submissions','protect_match_report_reviews','protect_match_report_operations','protect_match_clock_action_history','protect_match_event_history','protect_match_shootout_history','protect_match_squad_history')`]]);
  equal(pending.length,0,"Discipline fully synchronized");equal(empty.length,0,"No stale administrative cases/corrections/pause/conflicts");equal(new Set(immutable.map(t=>t.tgname)).size,7,"Immutable history guards present");
  const [disc,stages,resource]=await load(c,[["sfl_discipline","SELECT id FROM complaints UNION ALL SELECT id FROM complaint_appeals UNION ALL SELECT id FROM disciplinary_decisions"],
   ["sfl_match","SELECT tournament_id,publication_status FROM match_fixture_generations"],["sfl_scheduling","SELECT tournament_id,resources FROM tournament_schedule_resources"]]);
  equal(disc.length,0,"No invented complaints, appeals or manual decisions");equal(stages.length,1,"Only TEST04 fixture publication");check(stages[0].tournament_id===test04&&stages[0].publication_status==="PUBLISHED","TEST04 official fixtures");check(resource.length===1&&resource[0].tournament_id===test04,"Only TEST04 schedule resources");
  equal(resource[0].resources.venues.length,4,"Four configured IUH fields");equal(resource[0].resources.minimumTeamRestMinutes,1440,"24-hour configured rest");equal(resource[0].resources.maximumMatchesPerTeamPerDay,1,"One team match per day");equal(resource[0].resources.knockoutTiming.halfMinutes,25,"25-minute scheduled halves");
  check(schedules.every(s=>matchById.get(s.match_id)?.tournament_id===s.tournament_id)&&refTeam.every(r=>r.tournament_id===test04),"Scheduling cross-domain ownership");
 });
 Object.assign(counts,{institutions:10,usedInstitutions:5,admins:1,btc:5,captains:24,playingCaptains:0,historicalMembers:0,referees:12,mainRegistrations:45,mainRosterRows:810,unassignedManualMatches:1,groups:0});
 summary.passed=true;summary.completedAt=new Date().toISOString();c.state.verification.counts=counts;c.state.verification.initialData=summary;await c.save();c.log("Official524 data checks passed:24 clubs,480 players,37 pending applications,7 completed matches and one untouched final.");return summary;
}

async function verifyRuntimeAccess(c){
 check(c.state.resetSafety?.runtimeConfigurationRestored&&!c.state.resetSafety.seedModeActive,"Restore real SMTP/Auth runtime configuration before login verification");
 c.clearSessions();c.state.verification??={};const s=c.state.verification.access={passed:false,startedAt:new Date().toISOString(),total:524,successful:0,tested:0,failed:0,results:[],scope:"Normal Auth login cookie plus GET /auth/me for every manifest account"};
 equal(c.manifest.accounts.length,524,"Exact login manifest");
 for(let offset=0;offset<c.manifest.accounts.length;offset+=4){const batch=c.manifest.accounts.slice(offset,offset+4),result=await Promise.allSettled(batch.map(async a=>{const {user}=await c.api(a.key,"GET","/auth/me");equal(user.userId,a.id,`Authenticated identity ${a.key}`);same(user.roles,a.roles,`Authenticated roles ${a.key}`);return{key:a.key,result:"LOGIN_OK"};}));
  let failed;for(let i=0;i<result.length;i++){s.tested++;if(result[i].status==="fulfilled"){s.successful++;s.results.push(result[i].value);}else{s.failed++;const e=result[i].reason;failed??=batch[i].key;s.results.push({key:batch[i].key,result:"LOGIN_FAILED",status:e.status??null,code:e.body?.error?.code??null});}}
  await c.save();if(failed)throw Error(`[official524/verify] Actual login/session failed for ${failed}; no access PASS was recorded`);
  if(offset%40===0||s.tested===524)c.log(`Verified actual login/session ${s.tested}/524.`);
 }
 equal(s.successful,524,"All actual logins");equal(s.failed,0,"No blocked fixture accounts");s.passed=true;s.completedAt=new Date().toISOString();s.successfulLogins=524;s.testedAccounts=524;s.loginChecksPassed=true;c.state.verification.runtimeAccess=s;await c.save();return s;
}

async function verifyPermissions(c){
 c.state.verification??={};const s=c.state.verification.permissions={passed:false,startedAt:new Date().toISOString(),checks:[],scope:"Read-only API authorization; no business mutation probes"};
 async function allowed(label,key,path,validate){let data;try{data=await c.api(key,"GET",path);if(validate)validate(data);s.checks.push({label,userKey:key??"guest",endpoint:path,status:200,passed:true});await c.save();return data;}catch(e){s.checks.push({label,userKey:key??"guest",endpoint:path,status:e.status??null,code:e.body?.error?.code??null,passed:false});await c.save();throw Error(`[official524/verify] Allowed read failed: ${label}`);}}
 async function denied(label,key,path,statuses){try{await c.api(key,"GET",path);}catch(e){const ok=statuses.includes(e.status);s.checks.push({label,userKey:key??"guest",endpoint:path,status:e.status??null,code:e.body?.error?.code??null,passed:ok});await c.save();check(ok,`Expected permission status for ${label}; observed ${e.status??"network/server failure"}`);return;}s.checks.push({label,userKey:key??"guest",endpoint:path,status:200,passed:false});await c.save();throw Error(`[official524/verify] Unexpected access: ${label}`);}
 const tid=tourId(c,"TEST04"),final=c.state.finalMatchId??c.state.finalMatch.matchId,t01=c.state.teams.T01,t05=c.state.teams.T05,red=player(c,"t01.player08");
 await allowed("Guest sees24 public clubs",null,"/public/teams?limit=100",d=>{equal(d.total,24,"Public clubs");check(d.items.every(t=>!["captainId","contactEmail","contactPhone"].some(k=>Object.hasOwn(t,k))),"Public club privacy");});
 await allowed("Guest sees four published tournaments",null,"/tournaments?limit=100",d=>equal((d.items??d.tournaments).length,4,"Public tournament count"));
 await allowed("Five active public institutions",null,"/institutions",d=>equal(d.institutions.length,5,"Public active school count"));
 for(const t of c.manifest.tournaments)await allowed(`Guest fixture publication ${t.key}`,null,`/tournaments/${tourId(c,t.key)}/fixtures/public`,d=>{check(Array.isArray(d.stages),"Public fixture contract");equal(d.stages.length,t.key==="TEST04"?1:0,"Only published fixture stage visible");});
 await allowed("IUH BTC manages TEST04", "btc",`/tournaments/${tid}/referee-team/assignments`,d=>{const row=d.matches.find(m=>m.matchId===final);check(row?.status==="UNASSIGNED"&&!row.slots.length&&!row.publication,"Untouched final assignment workspace");});
 for(const key of["btc.hutech","btc.uef","btc.huit","btc.hcmute"])for(const t of c.manifest.tournaments)await denied("Other school BTC cannot manage IUH tournament",key,`/tournaments/${tourId(c,t.key)}/referee-team/assignments`,[404]);
 await denied("Admin is not tournament organizer","admin",`/tournaments/${tid}/referee-team/assignments`,[403]);await denied("Guest cannot manage",null,`/tournaments/${tid}/referee-team/assignments`,[401]);
 await allowed("Captain owns its club",t01.captainKey,"/teams/my/managed",d=>same(d.teams.map(t=>t.id),[t01.id],"Owned captain club"));
 await allowed("Captain reads owned invitations",t01.captainKey,`/teams/${t01.id}/tournaments/${tid}/invitations`,d=>check(Array.isArray(d.invitations),"Invitation response"));
 await denied("Captain cannot read another club's invitations",t01.captainKey,`/teams/${t05.id}/tournaments/${tid}/invitations`,[403]);
 await denied("Player cannot use Captain management","t01.player01","/teams/my/managed",[403]);await denied("Viewer cannot use Captain management","viewer01","/teams/my/managed",[403]);
 await allowed("Player reads own final suspension","t01.player08",`/players/${red.id}/tournaments/${tid}/suspension?matchId=${final}`,d=>{equal(d.isSuspended,true,"Player08 suspended in final");check(d.sanctions.some(b=>b.isActive&&b.type==="RED_CARD"&&b.remainingMatches===1),"Personal suspension reason");});
 await denied("Player cannot read another person's suspension","t01.player09",`/players/${red.id}/tournaments/${tid}/suspension?matchId=${final}`,[403]);
 await allowed("Captain sees its player's discipline",t01.captainKey,`/tournaments/${tid}/suspensions?teamId=${t01.id}`,d=>check(d.suspensions.some(b=>b.playerId===red.id&&b.isActive&&b.reason),"Captain suspension reason"));
 await denied("Captain cannot read another team's discipline",t01.captainKey,`/tournaments/${tid}/suspensions?teamId=${t05.id}`,[403]);
 await allowed("BTC sees final eligibility without creating a sheet","btc",`/matches/${final}/squads/${t01.id}`,d=>{const p=d.roster.players.find(p=>p.id===red.id);check(p&&!p.eligible&&p.reasons.length,"Suspended player disabled in canonical roster");equal(d.squad.entries.length,0,"No final sheet");});
 await denied("Captain preparation waits for published referee assignment",t01.captainKey,`/matches/${final}/squads/${t01.id}`,[409]);
 const first=(await rows(c,"sfl_match","SELECT match_id FROM match_bracket_slots WHERE tournament_id=$1 AND round_number=1 AND position=1",[tid]))[0].match_id;
 await allowed("Assigned referee reads completed context","referee01",`/matches/${first}/referee-context`,d=>equal(d.match.id,first,"Assigned referee match"));
 for(const key of c.manifest.refereeKeys.slice(7))await denied("Unassigned final referee has no match context",key,`/matches/${final}/referee-context`,[403]);
 await denied("Viewer cannot use referee context","viewer01",`/matches/${first}/referee-context`,[403]);
 const guest=await allowed("Guest reads scheduled final",null,`/matches/${final}/live-state`,d=>{equal(d.match.id,final,"Public final ID");equal(d.match.status,"SCHEDULED","Public final stage");equal(d.result,null,"No unofficial final result");equal(d.lineups.length,0,"No public final lineup");equal(d.events.length,0,"No final events");check(!["administrativeCases","complaints","decisions","evidence"].some(k=>Object.hasOwn(d,k)),"Public state excludes internal dossiers");});
 await allowed("Viewer sees same final public state","viewer01",`/matches/${final}/live-state`,d=>{equal(d.match.status,guest.match.status,"Guest/viewer consistency");equal(d.result,null,"Viewer has no final score");});
 await allowed("Guest sees published cards only",null,`/tournaments/${tid}/cards`,d=>{equal(d.cards.length,8,"Published scorecard cards");check(d.cards.every(card=>!Object.hasOwn(card,"issuedBy")),"Card issuer privacy");});
 await denied("Guest cannot read internal match administration",null,`/matches/${first}/administration`,[401]);await denied("Viewer cannot read internal match administration","viewer01",`/matches/${first}/administration`,[403]);
 await denied("Guest cannot read complaints",null,`/tournaments/${tid}/complaints`,[401]);await denied("Viewer cannot read complaints","viewer01",`/tournaments/${tid}/complaints`,[403]);
 s.passed=true;s.completedAt=new Date().toISOString();s.total=s.checks.length;s.successful=s.checks.length;await c.save();return s;
}
async function verifyRuntimeAccessTargeted(c){return verifyPermissions(c);}
module.exports={verifyInitialData,verifyRuntimeAccess,verifyPermissions,verifyRuntimeAccessTargeted,checkVerifierDependencies};
