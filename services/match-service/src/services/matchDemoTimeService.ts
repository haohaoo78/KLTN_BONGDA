import { periodTiming,clockBreakSeconds } from "@sfl/shared";
import { getPool } from "../lib/db";
import { matchDemoEnabled } from "./demoRuntime";
import { AppError } from "../lib/errors";
import { demoTimeAllowed,matchOperationNow } from "./matchOperationTime";
import { getEffectiveMatchRules } from "./matchOperationRulesService";
import { assertOperationActor } from "./matchOperationReadinessService";
import { readOperationSchedule,withOperationScheduleLock } from "../scheduling/repositories/matchOperationReadinessRepository";
import { getTournamentScheduleSettings } from "../scheduling/services/schedulingService";
import { clockAccrued,type ClockRow } from "../repositories/matchClockRepository";
import { publishMatchUpdate } from "../realtime/matchRealtime";
import { complaintDeadline } from "./complaintDeadlineService";
import { getPool as getDisciplinePool } from "../discipline/lib/db";
import { notifyMatchCaptains } from "./matchPreparationNotification";

const labels = {LINEUP:"Đến mốc lập đội hình",PREMATCH:"Đến giờ chuẩn bị",KICKOFF:"Đến giờ thi đấu",WAIT_END:"Hết 15 phút chờ",ADVANCE_MINUTE:"Tiến 1 phút",PERIOD_END:"Hết thời gian hiệp đấu",HALF_TIME_END:"Hết giờ nghỉ giữa hiệp",COMPLAINT_END:"Hết hạn khiếu nại",APPEAL_END:"Hết hạn kháng nghị"};
export type DemoTimeAction = "ENABLE"|"DISABLE"|keyof typeof labels;

async function qd11WaitingTeams(matchId:string,minimumPlayers:number){
 const result=await getPool().query(`SELECT ms.team_id,ms.response_choice,
  COUNT(l.player_id) FILTER(WHERE l.is_starting)::int AS starters,
  COUNT(l.player_id) FILTER(WHERE l.is_starting AND f.status='PRESENT_VALID')::int AS present,
  COUNT(l.player_id) FILTER(WHERE l.is_starting AND f.player_id IS NOT NULL)::int AS checked
  FROM match_squads ms JOIN lineups l ON l.match_id=ms.match_id AND l.team_id=ms.team_id
  LEFT JOIN match_player_field_checks f ON f.match_id=l.match_id AND f.team_id=l.team_id AND f.player_id=l.player_id
  WHERE ms.match_id=$1 GROUP BY ms.team_id,ms.response_choice`,[matchId]);
 return result.rows.filter(row=>row.response_choice==="KEEP_WAIT"&&row.starters>0&&row.checked===row.starters&&row.present<minimumPlayers)
  .map(row=>({teamId:row.team_id as string,present:Number(row.present),minimum:minimumPlayers}));
}

export async function demoDeadlineTarget(matchId: string, action: "COMPLAINT_END" | "APPEAL_END", complaintId?: string) {
 let publishedAt: string | undefined;
 if (action === "APPEAL_END") {
  if (!complaintId) throw new AppError(409,"Chọn hồ sơ đã có quyết định khiếu nại.","DEMO_TIME_TARGET_UNAVAILABLE");
  const complaint=(await getDisciplinePool().query("SELECT reviewed_at,status FROM complaints WHERE id=$1 AND match_id=$2",[complaintId,matchId])).rows[0];
  if (!complaint || !["APPROVED","REJECTED","CLOSED"].includes(complaint.status) || !complaint.reviewed_at) throw new AppError(409,"Hồ sơ chưa có quyết định được công bố trong trận này.","DEMO_TIME_TARGET_UNAVAILABLE");
  publishedAt=new Date(complaint.reviewed_at).toISOString();
 }
 const deadline=await complaintDeadline(matchId,publishedAt);
 return Date.parse(deadline.deadline)+1;
}

export async function demoTimeWorkspace(matchId: string, complaintId?: string) {
 const row=(await getPool().query("SELECT m.tournament_id,m.status AS match_status,d.*,c.phase AS clock_phase,c.phase_started_at AS clock_phase_started_at FROM matches m LEFT JOIN match_demo_times d ON d.match_id=m.id LEFT JOIN match_clock_states c ON c.match_id=m.id WHERE m.id=$1",[matchId])).rows[0];
 if(!row)throw new AppError(404,"Không tìm thấy trận.","MATCH_NOT_FOUND");
 if(!demoTimeAllowed(row.tournament_id, await matchDemoEnabled()))return {available:false as const};
 const lastAction=row.enabled===true?(await getPool().query("SELECT action FROM match_demo_time_history WHERE match_id=$1 ORDER BY revision DESC LIMIT 1",[matchId])).rows[0]?.action:null;
 const activeAction=["LINEUP","PREMATCH","KICKOFF","WAIT_END"].includes(lastAction)?lastAction as "LINEUP"|"PREMATCH"|"KICKOFF"|"WAIT_END":null;
 const deadlines:Record<string,{allowed:boolean;reason?:string}>={};
 for(const action of ["COMPLAINT_END","APPEAL_END"] as const){
  if(!["FINISHED","VERIFIED","LOCKED"].includes(row.match_status)){deadlines[action]={allowed:false,reason:"Trận chưa kết thúc."};continue;}
  try{const target=await demoDeadlineTarget(matchId,action,complaintId);deadlines[action]={allowed:target>(await matchOperationNow(matchId)).getTime()};}
  catch(error){deadlines[action]={allowed:false,reason:error instanceof Error?error.message:"Chưa đủ mốc thời gian."};}
 }
 const effectiveNow=await matchOperationNow(matchId),operationSchedule=await readOperationSchedule(matchId);
 const operationRules=await getEffectiveMatchRules(matchId);
 const preparationMinutes=operationRules.rules.values.lineupEditMinutes??operationRules.rules.values.lineupSubmissionMinutes;
 const scheduledDate=operationSchedule?.schedule.scheduledDate??null,kickoff=Date.parse(scheduledDate??"");
 const waitingTeams=effectiveNow.getTime()>=kickoff
  &&typeof operationRules.rules.values.minimumPlayers==="number"
  ?await qd11WaitingTeams(matchId,operationRules.rules.values.minimumPlayers):[];
 for(const team of waitingTeams)deadlines.WAIT_END={allowed:effectiveNow.getTime()<kickoff+15*60000};
 const breakSeconds=row.clock_phase?clockBreakSeconds(row.clock_phase,operationRules.rules.values,operationRules.decisionMethod==="EXTRA_TIME_THEN_PENALTIES"):0;
 const breakEndsAt=breakSeconds&&row.clock_phase_started_at?new Date(new Date(row.clock_phase_started_at).getTime()+breakSeconds*1000).toISOString():null;
 if(["HALF_TIME","EXTRA_TIME_HALF_TIME","REGULATION_COMPLETE"].includes(row.clock_phase)&&breakEndsAt)deadlines.HALF_TIME_END={allowed:effectiveNow.getTime()<Date.parse(breakEndsAt)};
 return {available:true as const,enabled:row.enabled===true,activeAction,revision:row.revision??0,used:row.revision!=null,
  effectiveNow:effectiveNow.toISOString(),realNow:new Date().toISOString(),scheduledDate,
  preparationMinutes:typeof preparationMinutes==="number"?preparationMinutes:null,minimumPlayers:operationRules.rules.values.minimumPlayers??null,
  phase:row.clock_phase??"NOT_STARTED",breakEndsAt,breakDurationSeconds:breakSeconds,
  waitingTeams,actions:labels,deadlines};
}

export async function changeDemoTime(matchId:string,actorId:string,input:{action:DemoTimeAction;expectedRevision:number;expectedClockVersion:number;complaintId?:string;teamId?:string},organizerDeadline=false) {
 if(!input||!["ENABLE","DISABLE",...Object.keys(labels)].includes(input.action)||!Number.isInteger(input.expectedRevision)||input.expectedRevision<0||!Number.isInteger(input.expectedClockVersion)||input.expectedClockVersion<0)throw new AppError(400,"Cần thao tác và phiên bản hiện hành của phiên kiểm thử/đồng hồ.","DEMO_TIME_INVALID");
 return withOperationScheduleLock(matchId,async context=>{
  const deadlineAction=input.action==="COMPLAINT_END"||input.action==="APPEAL_END";
  if(organizerDeadline&&!deadlineAction)throw new AppError(403,"BTC không điều khiển thời gian tác nghiệp của trọng tài.","FORBIDDEN");
  if(!organizerDeadline)await assertOperationActor(context,actorId,"FINALIZE");
  const client=await getPool().connect();
   let preparationNotice: { teamIds: string[]; tournamentId: string; revision: number } | null = null;
  try {
   await client.query("BEGIN");
   const match=(await client.query("SELECT * FROM matches WHERE id=$1 FOR UPDATE",[matchId])).rows[0];
   if(!match||!demoTimeAllowed(match.tournament_id, await matchDemoEnabled()))throw new AppError(403,"Demo Mode chỉ dành cho giải được cho phép trong Development/Test.","DEMO_TIME_DISABLED");
   const tournament=await getTournamentScheduleSettings(match.tournament_id);
   if(!["PREPARING","IN_PROGRESS"].includes(tournament.status)||!(deadlineAction?["FINISHED","VERIFIED","LOCKED"]:["SCHEDULED","LINEUP_CONFIRMED","IN_PROGRESS"]).includes(match.status))throw new AppError(409,"Trạng thái giải hoặc trận không cho phép kiểm thử thời gian.","DEMO_TIME_MATCH_LOCKED");
   const before=(await client.query("SELECT * FROM match_demo_times WHERE match_id=$1 FOR UPDATE",[matchId])).rows[0];
   const clock=(await client.query<ClockRow>("SELECT * FROM match_clock_states WHERE match_id=$1 FOR UPDATE",[matchId])).rows[0];
   if((before?.revision??0)!==input.expectedRevision||(clock?.version??0)!==input.expectedClockVersion)throw new AppError(409,"Thời gian hoặc đồng hồ đã đổi. Tải lại trước khi thao tác.","DEMO_TIME_VERSION_CONFLICT");
   const realNow=new Date(),now=await matchOperationNow(matchId,client);
   let enabled=before?.enabled===true,offset=Number(before?.offset_milliseconds??0),target=now.getTime(),historyAction=input.action;
   const phase=clock?.phase??"NOT_STARTED";
   if(input.action==="ENABLE"){
    if(enabled)throw new AppError(409,"Demo Mode đã bật.","DEMO_TIME_ALREADY_ENABLED");
    if(phase!=="NOT_STARTED"||match.status==="IN_PROGRESS"||match.status==="FINISHED")throw new AppError(409,"Chỉ bật Demo Mode trước khi trận bắt đầu.","DEMO_TIME_MATCH_STARTED");
    enabled=true;offset=0;
   } else if(input.action==="DISABLE") {
    if(!enabled)throw new AppError(409,"Demo Mode đã tắt.","DEMO_TIME_NOT_ENABLED");
    // Only pre-match navigation is reversible; live events and expired deadlines stay audited.
    if(phase!=="NOT_STARTED"||!["SCHEDULED","LINEUP_CONFIRMED"].includes(match.status))throw new AppError(409,"Chỉ được tắt mốc Demo trước khi trận bắt đầu. Không quay lùi hiệp đấu, giờ nghỉ hoặc thời hạn sau trận.","DEMO_TIME_MATCH_STARTED");
    enabled=false;offset=0;
   } else {
    if(match.status==="FINISHED"&&!deadlineAction)throw new AppError(409,"Trận đã kết thúc; không tiến thời gian thêm.","DEMO_TIME_MATCH_LOCKED");
    const rules=await getEffectiveMatchRules(matchId,client),v=rules.rules.values,kickoff=Date.parse(context.schedule.scheduledDate);
    if(deadlineAction){
     target=await demoDeadlineTarget(matchId,input.action as "COMPLAINT_END"|"APPEAL_END",input.complaintId);
     if(target<=now.getTime())throw new AppError(409,"Đã hết thời hạn này.","DEMO_TIME_ALREADY_REACHED");
    } else if(["LINEUP","PREMATCH","KICKOFF","WAIT_END"].includes(input.action)){
     if(phase!=="NOT_STARTED")throw new AppError(409,"Trận đã bắt đầu; chỉ tiến trong hiệp hiện tại.","DEMO_TIME_PHASE_INVALID");
     const activeAction=before?.enabled===true?(await client.query("SELECT action FROM match_demo_time_history WHERE match_id=$1 ORDER BY revision DESC LIMIT 1",[matchId])).rows[0]?.action:null;
     if(activeAction===input.action){
      enabled=false;offset=0;historyAction="DISABLE";
     } else {
      const submissionMinutes=v.lineupSubmissionMinutes,preparationMinutes=v.lineupEditMinutes??submissionMinutes;
      if(input.action==="LINEUP"){
       if(typeof submissionMinutes!=="number")throw new AppError(409,"Điều lệ chưa xác định mốc mở đội hình.","DEMO_TIME_RULE_MISSING");
       target=kickoff-submissionMinutes*60000;
      } else if(input.action==="PREMATCH"){
       if(typeof preparationMinutes!=="number")throw new AppError(409,"Điều lệ chưa xác định mốc chuẩn bị trận.","DEMO_TIME_RULE_MISSING");
       target=kickoff-preparationMinutes*60000;
      } else if(input.action==="WAIT_END"){
       if(!input.teamId||![match.home_team_id,match.away_team_id].includes(input.teamId))throw new AppError(409,"Chọn đội đang chờ trước khi tiến hạn QĐ11.","DEMO_TIME_WAIT_NOT_ACTIVE");
       if(typeof v.minimumPlayers!=="number")throw new AppError(409,"Điều lệ chưa xác định số cầu thủ tối thiểu.","DEMO_TIME_RULE_MISSING");
       const teams=await qd11WaitingTeams(matchId,v.minimumPlayers);
       if(now.getTime()<kickoff||!teams.some(team=>team.teamId===input.teamId))throw new AppError(409,"Đội không ở trạng thái đã cam kết chờ cầu thủ hoặc hiện đã đủ số lượng tối thiểu.","DEMO_TIME_WAIT_NOT_ACTIVE");
       target=kickoff+15*60000;
       if(target<=now.getTime())throw new AppError(409,"Đã hết thời gian chờ.","DEMO_TIME_ALREADY_REACHED");
      } else target=kickoff;
      if(target<realNow.getTime()-1000)throw new AppError(409,"Đã qua mốc theo giờ thực. Demo Mode chỉ có thể tua tới các mốc tương lai.","DEMO_TIME_CANNOT_REWIND");
      enabled=true;offset=Math.max(0,target-realNow.getTime());
     }
    } else if(input.action==="HALF_TIME_END"){
     if(!["HALF_TIME","EXTRA_TIME_HALF_TIME","REGULATION_COMPLETE"].includes(phase)||!clock?.phase_started_at||phase==="REGULATION_COMPLETE"&&rules.decisionMethod!=="EXTRA_TIME_THEN_PENALTIES")throw new AppError(409,"Chưa ở thời gian nghỉ theo quy tắc.","DEMO_TIME_PHASE_INVALID");
     const seconds=clockBreakSeconds(phase,v,rules.decisionMethod==="EXTRA_TIME_THEN_PENALTIES");if(!seconds)throw new AppError(409,"Điều lệ chưa xác định thời lượng nghỉ.","DEMO_TIME_RULE_MISSING");
     target=new Date(clock.phase_started_at).getTime()+seconds*1000;
    } else {
     const period=periodTiming(phase,Number(v.periodMinutes),rules.extraTimeMinutes);
     if(!clock?.is_running||!period)throw new AppError(409,"Chỉ tiến thời gian trong hiệp đang chạy với quy tắc đầy đủ.","DEMO_TIME_PHASE_INVALID");
     const remaining=(period.nominalSeconds+(clock.added_time_seconds??0))*1000-clockAccrued(clock,now).elapsedMilliseconds;
     if(input.action==="PERIOD_END"&&remaining<=0)throw new AppError(409,"Thời điểm kết thúc đã qua; Demo không lùi đồng hồ hoặc đổi hiệp.","DEMO_TIME_ALREADY_REACHED");
     target=input.action==="ADVANCE_MINUTE"?now.getTime()+60000:now.getTime()+Math.max(0,remaining);
    }
    if(!Number.isFinite(target))throw new AppError(409,"Chưa có mốc thời gian hợp lệ.","DEMO_TIME_INVALID_TARGET");
    if(!["LINEUP","PREMATCH","KICKOFF","WAIT_END"].includes(input.action)){
     if(target<now.getTime()-1000)throw new AppError(409,"Đã qua mốc này. Demo Mode không quay lùi hoặc sửa lịch thi đấu.","DEMO_TIME_CANNOT_REWIND");
     enabled=true;offset=Math.max(offset,target-realNow.getTime());
    }
   }
   const after=(await client.query(`INSERT INTO match_demo_times(match_id,enabled,offset_milliseconds,revision,updated_by) VALUES($1,$2,$3,1,$4)
    ON CONFLICT(match_id) DO UPDATE SET enabled=$2,offset_milliseconds=$3,revision=match_demo_times.revision+1,updated_by=$4,updated_at=NOW() RETURNING *`,[matchId,enabled,offset,actorId])).rows[0];
    if(input.action==="PREMATCH"&&enabled)preparationNotice={teamIds:[match.home_team_id,match.away_team_id].filter(Boolean),tournamentId:match.tournament_id,revision:after.revision};
   // Invalidate forms opened before a time jump, without applying any clock transition.
   if(clock&&phase!=="NOT_STARTED")await client.query("UPDATE match_clock_states SET version=version+1 WHERE match_id=$1",[matchId]);
   await client.query("INSERT INTO match_demo_time_history(match_id,revision,action,actor_id,before_state,after_state,real_time,effective_time) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",[matchId,after.revision,historyAction,actorId,before??null,after,realNow,new Date(realNow.getTime()+(enabled?offset:0))]);
   await publishMatchUpdate(client,matchId,"match.demo-time.changed");
   await client.query("COMMIT");
  } catch(error){await client.query("ROLLBACK");throw error;} finally {client.release();}
   const notificationFailures=preparationNotice?await notifyMatchCaptains(preparationNotice.teamIds,matchId,preparationNotice.tournamentId,"Đã đến giờ chuẩn bị trận",`Trận ${matchId} đã đến mốc chuẩn bị theo điều lệ. Trọng tài đang kiểm tra đội hình; chỉ điều chỉnh và gửi lại khi trọng tài yêu cầu.`, `demo-preparation:${matchId}:${preparationNotice.revision}`):[];
   return {...await demoTimeWorkspace(matchId,input.complaintId),notificationFailures};
 });
}
