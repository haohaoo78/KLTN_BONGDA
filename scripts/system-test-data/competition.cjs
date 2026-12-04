"use strict";
// Official four-tournament orchestration. Importing this file performs no work.
// Historical sports data uses the real Match controllers in a bounded one-shot
// process in the official container. No result/status/event SQL is used here.
const DAY=86400000,OFFSET=7*3600000,KEYS=["TEST01","TEST02","TEST03","TEST04"];
const POSITION={code:"REFEREE",label:"Trọng tài chính",required:true,capabilities:["RECORD_EVENT","EDIT_EVENT","MANAGE_REPORT","FINALIZE"]};
const {ensureOperationBindings}=require('./operation-bindings.cjs');
const {assertPreparedRules}=require('./competition-rules.cjs');
const fail=m=>{throw Error(`[official-demo/competition] ${m}`);};
const api=(c,u,m,p,b)=>c.api(u,m,p,b);
const localDate=n=>new Date(Number(n)+OFFSET).toISOString().slice(0,10);
const ident=(v,label)=>{const x=typeof v==="string"?v:v?.id??v?.userId;if(!x)fail(`Missing ${label}`);return x;};
const unwrap=(v,k)=>{if(!v?.[k])fail(`Missing API ${k}`);return v[k];};
function item(c,key){const x=c.manifest.tournaments.find(t=>t.key===key);if(!x)fail(`Missing ${key}`);return x;}
function maps(c){for(const k of["tournaments","competitionProgress","supplements","venues"])c.state[k]??={};}
async function canonical(c,t){const x=unwrap(await api(c,t.btcKey,"GET",`/tournaments/${ident(c.state.tournaments[t.key],t.key)}`),"tournament");c.state.tournaments[t.key]=x;return x;}

function operationRules(){return{schemaVersion:1,lawCode:"VFF_7_433_2023",modifications:null,values:{
 startingPlayers:7,minimumPlayers:4,maxSubstitutes:13,goalkeepers:1,shirtNumbers:"UNIQUE_1_99",lineupSubmissionMinutes:15,lineupEditMinutes:15,
 lateLineupAuthority:"BTC xử lý ngoại lệ có lý do theo quy trình chuẩn bị trận hiện hành.",noLineupForfeitPolicy:"FORFEIT_0_3",periods:2,periodMinutes:25,halfTimeMinutes:10,
 clockMode:"CONTINUOUS",addedTime:"REFEREE_ALLOWANCE",timeoutsPerPeriod:0,timeoutSeconds:0,substitutionMode:"LIMITED",maxSubstitutions:7,
 substitutionOpportunities:4,returnSubstitutes:"NO",extraTimeSubstitutions:1,extraTimeOpportunities:1,redCardReduction:"REST_OF_MATCH",
 disciplineScope:"TOURNAMENT",suspensionStarts:"NEXT_TEAM_MATCH",cardResetPolicy:"CARRY_ALL",directRedSuspensionMatches:1,secondYellowSuspensionMatches:1,
 secondYellowAccumulation:"COUNT_FIRST",directRedYellowAccumulation:"COUNT_FIRST",shootoutDiscipline:"CARRY_CARDS",concurrentSanctions:"SEQUENTIAL",
 groupDrawPolicy:"ALLOW_DRAW",shootoutKicks:5,complaintAnchor:"ACTUAL_ENDED_AT",appealWindowHours:24,appealAnchor:"DECISION_PUBLISHED_AT",
 appealPolicy:"Đội trưởng gửi kháng nghị theo quy trình hiện hành trong 24 giờ từ quyết định được công bố.",complaintsBlockCompletion:"YES",
 completionWaitPolicy:"WAIT_DECLARED_WINDOWS",cancelledMatchPolicy:"REQUIRES_REPLACEMENT",matchInterruptionPolicy:"Trọng tài ghi nhận; BTC xử lý hồ sơ sự cố có căn cứ và lịch sử.",
 matchCancellationPolicy:"BTC quyết định qua hồ sơ hành chính có lý do và lịch sử.",resultRecognitionPolicy:"Trọng tài xác nhận biên bản thông thường; BTC duyệt biên bản được chuyển BTC theo quy trình hiện hành.",
 tournamentStartPolicy:"BTC_CONFIRM",tournamentCompletionPolicy:"BTC_CONFIRM",lateArrivalPolicy:"Kiểm tra thực tế, chờ 15 phút từ giờ thi đấu, chuyển BTC theo QĐ11 khi đủ chứng cứ.",
 headToHeadPolicy:"POINTS_GOAL_DIFFERENCE_GOALS_FOR"}};}

async function prepareCompetitions(c,selected=KEYS){maps(c);for(const key of selected){
 if(!KEYS.includes(key))fail(`Outside official scope ${key}`);
 const t=item(c,key),btc=c.state.accounts[t.btcKey],school=c.state.institutions[t.institutionKey],single=t.scope==="SINGLE_INSTITUTION",hybrid=t.format==="GROUP_AND_KNOCKOUT";
 if(t.btcKey!=="btc"||t.institutionKey!=="IUH"||t.footballFormat!==7)fail(`${key} owner/format mismatch`);
 if(!c.state.tournaments[key]){
  const reference=c.manifest.baseDate??c.manifest.referenceDate??c.state.referenceDate??localDate(Date.now());
  const input={name:t.name,description:"Bộ kiểm thử chính thức SÂN CỎ; bóng đá sinh viên, không thu phí. Dữ liệu cá nhân giả lập."+(t.format==="ROUND_ROBIN"?" Vòng tròn hai lượt: cho phép hòa, không có hiệp phụ, không đá luân lưu; đội đứng đầu bảng xếp hạng vô địch. Trường phân định knockout bắt buộc của mô hình không áp dụng cho giải vòng tròn.":""),location:"Khu vực tổ chức IUH, TP. Hồ Chí Minh",
   organizerName:"Ban tổ chức bóng đá sinh viên IUH",organizerContactName:btc.fullName,organizerEmail:btc.email,organizerPhone:btc.profileData?.phone??"02838940390",
   scope:t.scope,allowedInstitutionIds:single?[ident(school,"IUH")]:[],allInstitutionsAllowed:!single,allowedInstitutionLevels:["UNIVERSITY","COLLEGE"],
   defaultMaxTeamsPerInstitution:single?null:4,institutionTeamLimits:[],footballFormat:7,competitionFormat:t.format,
   competitionConfig:{groupCountMode:hybrid?"FIXED":"AUTO_BY_CAPACITY",groupCount:hybrid?4:null,groupAllocation:"BALANCED",sameInstitutionPolicy:"NONE",
    knockoutPairing:"GROUP_RANK",fixedPairingRule:"STANDARD_CROSSOVER",knockoutLegs:1,thirdPlaceMatch:t.thirdPlaceMatch===true,byePolicy:"AUTOMATIC",schedulingStartTime:"07:00",schedulingEndTime:"18:00"},
   // Current creation validation requires these knockout-only placeholders for
   // every format. RR operations use the published groupDrawPolicy ALLOW_DRAW;
   // neither placeholder enables penalties or extra time in a round-robin match.
   roundRobinLegs:t.roundRobinLegs??1,maxTeamsPerGroup:hybrid?4:null,knockoutDecisionMethod:"PENALTIES_ONLY",extraTimeMinutes:20,plannedPitchCount:4,playableHoursPerDay:11,
   minTeams:t.minTeams,maxTeams:t.maxTeams,minPlayers:14,maxPlayersPerTeam:20,minGoalkeepers:1,startDate:t.startDate,endDate:t.endDate,
   registrationStart:t.registrationStart??localDate(Date.parse(`${reference}T00:00:00+07:00`)-30*DAY),registrationEnd:t.registrationEnd??t.startDate,
   eligibilityDescription:single?"Sinh viên IUH, thành viên hợp lệ của đội IUH, tài khoản xác thực và xác nhận lời mời dự giải. Không thu phí.":"Sinh viên trường đại học/cao đẳng hợp lệ, thành viên hợp lệ của đội, tài khoản xác thực và xác nhận lời mời dự giải. Không thu phí.",
   pointsForWin:3,pointsForDraw:1,pointsForLoss:0,rankingCriteria:["POINTS","GOAL_DIFFERENCE","GOALS_FOR","HEAD_TO_HEAD","LOT_DRAW"],advancingTeamsPerGroup:hybrid?2:1,
   yellowCardsForSuspension:2,suspensionMatches:1,complaintWindowHours:24,minimumRestMinutes:1440,matchDurationMinutes:50,forfeitPolicy:"ORGANIZER_DECISION",forfeitWinnerScore:3,forfeitLoserScore:0};
  c.state.tournaments[key]=unwrap(await api(c,t.btcKey,"POST","/tournaments",input),"tournament");await c.save();
 }
 let tournament=await canonical(c,t),p=`/tournaments/${tournament.id}`;
 if(t.format==="ROUND_ROBIN"){
  c.state.competitionModelNotes??={};c.state.competitionModelNotes[key]={effectiveDecisionMethod:"ALLOW_DRAW",effectiveExtraTimeMinutes:0,penaltiesAllowed:false,
   requiredUnusedBaseFields:{knockoutDecisionMethod:"PENALTIES_ONLY",extraTimeMinutes:20},
   reason:"Current create validation requires knockout-only fields for every format; resolveMatchOperationRules ignores them for ROUND_ROBIN and applies published groupDrawPolicy ALLOW_DRAW.",
   displayLimitation:"The existing regulation-summary modal displays the raw knockout placeholder without checking competitionFormat; its RR penalty wording is not the operative match rule."};
 }
 if(!(tournament.rules?.publishedVersion>=1)||!tournament.rules.publishedAt)fail(`${key} base rules not published`);
 if(!c.state.supplements[key]){
  const versions=(await api(c,t.btcKey,"GET",`${p}/regulation-operation-rules`)).versions??[];
  let v=versions.find(x=>x.status==="PUBLISHED"&&x.baseRegulationVersion===tournament.rules.publishedVersion);
  if(!v){v=versions.find(x=>x.status==="DRAFT"&&x.baseRegulationVersion===tournament.rules.publishedVersion)??unwrap(await api(c,t.btcKey,"POST",`${p}/regulation-operation-rules`,{
   baseRegulationVersion:tournament.rules.publishedVersion,expectedRevision:Math.max(0,...versions.map(x=>x.revision)),rules:operationRules(),
   reason:"Công bố sân 7: hai hiệp 25 phút, nghỉ 10 phút; khiếu nại 24 giờ từ kết thúc thi đấu thực tế."}),"version");
   v=unwrap(await api(c,t.btcKey,"POST",`${p}/regulation-operation-rules/${v.revision}/publish`,{expectedRevision:v.revision}),"version");}
  c.state.supplements[key]=v;await c.save();
 }
 if(tournament.status==="DRAFT"){tournament=unwrap(await api(c,t.btcKey,"PUT",p,{status:"OPEN_REGISTRATION"}),"tournament");c.state.tournaments[key]=tournament;await c.save();}
 if(["OPEN_REGISTRATION","REGISTRATION_CLOSED"].includes(tournament.status))await api(c,t.btcKey,"PUT",`${p}/workflow-state`,{currentStep:2});
 const verifiedVersions=(await api(c,t.btcKey,"GET",`${p}/regulation-operation-rules`)).versions;
 const verifiedSupplement=verifiedVersions.find(v=>v.id===c.state.supplements[key].id);
 c.state.ruleReadiness??={};c.state.ruleReadiness[key]=assertPreparedRules(tournament,verifiedSupplement,operationRules());await c.save();
 c.log(`${key}: verified base and published supplement; ${tournament.status}; pending-review tournaments retain no draw, seeds, fixtures or schedules`);
}}

async function historical(c,command){
 if(!c.state.resetSafety?.resetComplete||c.seedMailBoundaryVerified!==true)fail("Historical replay requires completed reset and verified email suppression");
 const fs=require("node:fs/promises"),path=require("node:path"),container=(await c.docker(["compose","ps","-q","match-service"])).trim();
 if(!container||container.includes("\n"))fail("Exactly one official Match container required");
 const payload={namespace:c.manifest.namespace,runId:c.runId,seedAuthorized:"OFFICIAL_RESET_COMPLETED_EMAIL_DISABLED",...command},file=path.join(c.privateDir,"historical-match-command.json");
 await fs.writeFile(file,JSON.stringify(payload),{mode:0o600});
 await c.docker(["cp",path.join(c.root,"scripts/system-test-data/historical-replay.cjs"),`${container}:/tmp/sanco-official-historical-replay.cjs`]);
 await c.docker(["cp",file,`${container}:/tmp/sanco-official-historical-command.json`]);
 const output=await c.docker(["exec",container,"node","/tmp/sanco-official-historical-replay.cjs","/tmp/sanco-official-historical-command.json"],{timeout:600000});
 const line=output.split(/\r?\n/).find(x=>x.startsWith("OFFICIAL_REPLAY_RESULT="));if(!line)fail("Missing historical evidence");return JSON.parse(line.slice(23));
}
function resources(t,tour,venues){const declared=operationRules().values;const timing={halfMinutes:declared.periodMinutes,halftimeBreakMinutes:declared.halfTimeMinutes,preparationBeforeMinutes:15,transitionAfterMinutes:15,extraTimeReserveMinutes:0,penaltyReserveMinutes:0};
 return{competitionStartDate:t.startDate,competitionEndDate:t.endDate,officialCompetitionStartDate:t.startDate,officialCompetitionEndDate:t.endDate,allowedWeekdays:[0,1,2,3,4,5,6],
 slots:[{id:"iuh-official",label:"IUH 07:00–18:00",start:"07:00",end:"18:00"}],blockedDates:[],groupTiming:{...timing},knockoutTiming:{...timing,penaltyReserveMinutes:20},
 minimumTeamRestMinutes:1440,maximumMatchesPerTeamPerDay:1,travelBufferMinutes:0,setupRegulationVersion:tour.rules.publishedVersion,scheduleMode:"CENTRALIZED",maximumRoundsPerDay:1,requireSimultaneousGroupFinalRound:false,
 venues:venues.map(v=>({id:v.id,code:v.code,name:v.name,location:v.location,pitchType:7,active:true,weekdays:[0,1,2,3,4,5,6],availableFrom:"07:00",availableTo:"18:00",turnaroundMinutes:15,
 unavailablePeriods:[],availabilityConfirmed:true,availabilityStartDate:t.startDate,availabilityEndDate:t.endDate}))};}

async function advanceTest04(c){maps(c);const t=item(c,"TEST04"),progress=c.state.competitionProgress.TEST04??={};let tour=await canonical(c,t),p=`/tournaments/${tour.id}`;
 if(tour.status==="OPEN_REGISTRATION"){await c.poll(async()=>(await canonical(c,t)).status==="REGISTRATION_CLOSED",{timeoutMs:60000,intervalMs:1000,label:"TEST04 expired registration"});tour=await canonical(c,t);}
 if(tour.status==="REGISTRATION_CLOSED"){
  const rows=(await c.sql("sfl_team","SELECT id,status FROM team_registrations WHERE tournament_id=$1 ORDER BY submission_sequence,submitted_at,id",[tour.id])).rows;if(rows.length!==8)fail("TEST04 requires8 submitted registrations");
  for(const r of rows){if(r.status==="APPROVED")continue;if(r.status!=="PENDING")fail(`Unexpected registration ${r.status}`);
   try{await api(c,t.btcKey,"PUT",`/registrations/${r.id}`,{status:"APPROVED",notes:"BTC IUH đã đối chiếu18 cầu thủ xác nhận và duyệt hồ sơ kiểm thử hợp lệ."});}
   catch(e){if(e.body?.error?.code!=="REGISTRATION_DECISION_SYNC_PENDING")throw e;}
   await c.poll(async()=>(await c.sql("sfl_team","SELECT status FROM team_registrations WHERE id=$1",[r.id])).rows[0]?.status==="APPROVED",{timeoutMs:90000,intervalMs:1000,label:"TEST04 approval synchronization"});}
  c.state.tournaments.TEST04=unwrap(await api(c,t.btcKey,"PUT",p,{status:"ROSTER_LOCKED"}),"tournament");await c.save();tour=await canonical(c,t);
 }
 if(tour.status==="ROSTER_LOCKED"){
  if(!(await api(c,t.btcKey,"GET",`${p}/draw-public`)).draw){const history=(await api(c,t.btcKey,"GET",`${p}/draw-management`)).history??[];
   let d=history.find(x=>x.method==="MANUAL"&&["DRAFT","CONFIRMED"].includes(x.status));
   if(!d)d=unwrap(await api(c,t.btcKey,"POST",`${p}/draw-management/drafts`,{method:"MANUAL",groupCount:1,maxTeamsPerGroup:8,noSameInstitution:false,
    groups:[{name:"Nhánh loại trực tiếp",teamIds:t.teamKeys.map(k=>ident(c.state.teams[k],k)),positions:[1,2,3,4,5,6,7,8]}],changeReason:"Bố trí kiểm thử T01–T08 theo vị trí để thuật toán hiện hành tạo bốn cặp tứ kết."}),"draw");
   if(d.status==="DRAFT")await api(c,t.btcKey,"POST",`${p}/draw-management/confirm`,{method:"MANUAL"});await api(c,t.btcKey,"POST",`${p}/draw-management/publish`,{method:"MANUAL"});}
  c.state.tournaments.TEST04=unwrap(await api(c,t.btcKey,"PUT",p,{status:"PREPARING"}),"tournament");await c.save();tour=await canonical(c,t);
 }
 if(!["PREPARING","IN_PROGRESS"].includes(tour.status))fail(`Unexpected TEST04 ${tour.status}`);
 if(!progress.fixturesPublished){await api(c,t.btcKey,"POST",`${p}/fixtures/generate`,{legs:1});await api(c,t.btcKey,"POST",`${p}/fixtures/validate`,{});await api(c,t.btcKey,"POST",`${p}/fixtures/publish`,{});progress.fixturesPublished=true;await c.save();}
 const all=(await c.sql("sfl_match",`SELECT m.id,m.status,b.round_number,b.position,b.slot_type FROM matches m JOIN match_bracket_slots b ON b.match_id=m.id WHERE m.tournament_id=$1 ORDER BY b.round_number,b.position`,[tour.id])).rows;
 const q=all.filter(m=>m.round_number===1&&m.slot_type!=="THIRD_PLACE").sort((a,b)=>a.position-b.position),s=all.filter(m=>m.round_number===2&&m.slot_type!=="THIRD_PLACE").sort((a,b)=>a.position-b.position),bronze=all.find(m=>m.slot_type==="THIRD_PLACE"),final=all.find(m=>m.round_number===3&&m.slot_type!=="THIRD_PLACE");
 if(all.length!==8||q.length!==4||s.length!==2||!bronze||!final)fail("TEST04 official bracket must have8 fixtures");const ordered=[...q,...s,bronze,final];
 c.state.finalMatchId=final.id;c.state.manualRefereeMatchId=final.id;c.state.manualRefereeTournamentKey="TEST04";
 if(!progress.rulesApplied){progress.ruleBindingEvidence=await ensureOperationBindings(c,tour.id,t.btcKey);progress.rulesApplied=true;await c.save();}
 for(let n=1;n<=4;n++){const k=`IUH_${n}`;if(!c.state.venues[k]){const v=unwrap(await api(c,t.btcKey,"POST","/venues",{name:`Sân ${n} – IUH`,location:"Khu vực tổ chức IUH, TP. Hồ Chí Minh",capacity:500,surface:"ARTIFICIAL_TURF"}),"venue");c.state.venues[k]={...v,code:k};await c.save();}}
 const venues=[1,2,3,4].map(n=>c.state.venues[`IUH_${n}`]),start=Date.parse(`${t.startDate}T00:00:00+07:00`),at=(delta,h)=>`${localDate(start+delta*DAY)}T${h}:00+07:00`;
 // D-6 quarterfinals, D-4 semifinals, D-2 bronze, D+1 final. Every path rests >24h.
 const times=[at(2,"09:00"),at(2,"11:00"),at(2,"13:00"),at(2,"15:00"),at(4,"09:00"),at(4,"11:00"),at(6,"09:00"),at(9,"15:00")];
 if(!progress.schedulesPublished){const entries=Object.fromEntries(ordered.map((m,i)=>[m.id,{scheduledAt:times[i].slice(0,19),durationMinutes:null,venue:venues[i%4].code,slotId:"iuh-official",refereeNames:[],locked:false,notes:"Lịch chính thức được kiểm tra qua validator hiện hành; phát lại lịch sử có giới hạn."}]));
  progress.scheduleEvidence=await historical(c,{mode:"schedule",tournamentId:tour.id,actor:c.state.accounts[t.btcKey],historicalAt:new Date(start-DAY).toISOString(),resources:resources(t,tour,venues),entries});progress.schedulesPublished=true;await c.save();}
 if(c.seedMailBoundaryVerified!==true)fail("Referee APIs require verified SMTP suppression");
 let team=await api(c,t.btcKey,"GET",`${p}/referee-team`);for(const k of c.manifest.refereeKeys){const a=c.state.accounts[k];if((team.members??[]).some(m=>m.userId===ident(a,k)))continue;
  await api(c,t.btcKey,"POST",`${p}/referee-team`,{requestId:c.id(`referee-team:TEST04:${k}`),email:a.email,fullName:a.fullName,profile:{organization:"Trọng tài kiểm thử SÂN CỎ",formats:[7],positions:["REFEREE"],level:"CITY",experienceYears:3,unavailablePeriods:[],notes:"Hồ sơ giả lập; không gửi SMTP đến định danh Gmail kiểm thử."}});team=await api(c,t.btcKey,"GET",`${p}/referee-team`);}
 const config=await api(c,t.btcKey,"GET",`${p}/referee-team/configuration`);if(!config.configuration)await api(c,t.btcKey,"PUT",`${p}/referee-team/configuration`,{expectedRevision:config.revision,configuration:{defaultPositions:[POSITION],overrides:[],minimumRestMinutes:1440}});
 let workspace=await api(c,t.btcKey,"GET",`${p}/referee-team/assignments`);const selected=[];
 for(let i=0;i<7;i++){const r=workspace.matches.find(m=>m.matchId===ordered[i].id);if(!r)fail("Missing assignment row");if(r.status==="PUBLISHED")continue;
  await api(c,t.btcKey,"PUT",`${p}/referee-team/assignments/${r.matchId}`,{expectedRevision:r.revision,configurationRevision:r.configurationRevision,scheduleSignature:r.scheduleSignature,slots:[{position:"REFEREE",refereeId:ident(c.state.accounts[`referee${String(i+1).padStart(2,"0")}`],"referee")}]});selected.push(r.matchId);}
 workspace=await api(c,t.btcKey,"GET",`${p}/referee-team/assignments`);if(selected.length)await api(c,t.btcKey,"POST",`${p}/referee-team/assignments/publish`,{requestId:c.id("referee-publication:TEST04:first7"),matches:workspace.matches.filter(m=>selected.includes(m.matchId)).map(m=>({matchId:m.matchId,expectedRevision:m.revision,configurationRevision:m.configurationRevision,scheduleSignature:m.scheduleSignature}))});
 tour=await canonical(c,t);if(tour.status==="PREPARING"){c.state.tournaments.TEST04=unwrap(await api(c,t.btcKey,"POST",`${p}/operations/start`,{}),"tournament");await c.save();}
 if(!progress.historicalReplayComplete){const scores=[[3,1],[2,0],[1,1],[2,1],[2,1],[3,0],[2,0]];
  progress.replayEvidence=await historical(c,{mode:"matches",tournamentId:tour.id,finalMatchId:final.id,actor:c.state.accounts[t.btcKey],teams:Object.fromEntries(t.teamKeys.map(k=>[ident(c.state.teams[k],k),{key:k,captain:c.state.accounts[c.manifest.teams.find(x=>x.key===k).captainKey]}])),
   matches:ordered.slice(0,7).map((m,i)=>({matchId:m.id,scheduledAt:times[i],score:scores[i],referee:c.state.accounts[`referee${String(i+1).padStart(2,"0")}`],shootout:i===2,redShirt:i===4?8:null}))});progress.historicalReplayComplete=true;await c.save();}
 workspace=await api(c,t.btcKey,"GET",`${p}/referee-team/assignments`);const f=workspace.matches.find(m=>m.matchId===final.id);if(!f||f.status!=="UNASSIGNED"||f.slots.length||f.publication)fail("Final must remain entirely UNASSIGNED");
 c.state.finalMatch={matchId:final.id,tournamentKey:"TEST04",scheduledAt:times[7],homeTeamKey:"T01",awayTeamKey:"T05",suspendedPlayerKey:"t01.player08",eligibleRefereeKeys:c.manifest.refereeKeys.slice(7),refereeStatus:"UNASSIGNED"};
 await api(c,t.btcKey,"PUT",`${p}/workflow-state`,{currentStep:6});
 await c.save();c.log("TEST04:8 official fixtures,7 completed through real lifecycle; final T01–T05 scheduled and unassigned");
}
module.exports={prepareCompetitions,advanceTest04,operationRules,resources};
