import type { MatchPreparation,MatchSquad,SquadEntry,SquadRoster,PreparationIssue,EffectiveMatchRules,FieldCheck } from "@sfl/shared";
import { createHash } from "node:crypto";
import { getPool } from "../lib/db";
import { config } from "../config";
import { matchOperationNow } from "./matchOperationTime";
import { AppError } from "../lib/errors";
import { matchTimeLabel } from "../lib/matchTimeLabel";
import { getEffectiveMatchRules } from "./matchOperationRulesService";
import { checkPlayerSuspension, getSuspensions } from "../discipline/services/disciplineService";
import { withOperationScheduleLock,readOperationSchedule } from "../scheduling/repositories/matchOperationReadinessRepository";
import { getTournamentScheduleSettings } from "../scheduling/services/schedulingService";
import { squadEntries,squadRecord,squadHistory,squadTransaction,replaceSquadEntries,type SquadQuery } from "../repositories/matchSquadRepository";
import { publishMatchUpdate } from "../realtime/matchRealtime";
import { validateSquad } from "./matchSquadValidation";
import { notifyMatchCaptains,notifyMatchReferees } from "./matchPreparationNotification";
import { getPublishedDraw } from "./fixtureGenerationService";
const signature=(r:EffectiveMatchRules)=>createHash("sha256").update(JSON.stringify(r)).digest("hex");
const revision=(n:unknown)=>{if(!Number.isInteger(n)||Number(n)<0)throw new AppError(400,"Cần expectedRevision không âm để tránh ghi đè đội hình.","SQUAD_VERSION_REQUIRED");return Number(n);};
export function parseSquadEntries(input:unknown):SquadEntry[]{
 if(!Array.isArray(input)||input.length>100)throw new AppError(400,"Danh sách đội hình không hợp lệ.","SQUAD_INVALID");
 return input.map(p=>{if(!p||typeof p.playerId!=="string"||!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(p.playerId)||typeof p.isStarting!=="boolean"||p.position!=null&&(typeof p.position!=="string"||p.position.length>50)||p.jerseyNumber!=null&&(!Number.isInteger(p.jerseyNumber)||p.jerseyNumber<1))throw new AppError(400,"Cầu thủ, số áo hoặc vị trí không hợp lệ.","SQUAD_INVALID");return {playerId:p.playerId,jerseyNumber:p.jerseyNumber??null,position:p.position?.trim().toUpperCase()||null,isStarting:p.isStarting};});
}
export async function matchRoster(tournamentId:string,teamId:string,matchId:string,q?:SquadQuery):Promise<SquadRoster>{
 let response:Response;try{response=await fetch(new URL(`/internal/tournaments/${tournamentId}/teams/${teamId}/match-roster`,config.organizationServiceUrl),{headers:{"x-gateway-internal-key":config.internalApiKey},signal:AbortSignal.timeout(6000)});}catch{throw new AppError(503,"Không thể kiểm tra roster chính thức.","SQUAD_ROSTER_UNAVAILABLE");}
 if(!response.ok)throw new AppError(502,"Không đọc được roster chính thức; không dùng danh sách CLB thay thế.","SQUAD_ROSTER_UNAVAILABLE");
 const {roster}=await response.json() as {roster:SquadRoster};if(roster?.teamId!==teamId||roster.tournamentId!==tournamentId||!Array.isArray(roster.players))throw new AppError(502,"Dữ liệu roster không hợp lệ.","SQUAD_ROSTER_INVALID");
 await Promise.all(roster.players.map(async p=>{
  if(!p.eligible)return;
  try{if(await checkPlayerSuspension(p.id,tournamentId,matchId,q)){p.eligible=false;p.reasons.push("Cầu thủ đang bị treo giò trong trận này.");
   const bans=(await getSuspensions(tournamentId,p.id)).filter(ban=>ban.isActive||ban.statusReason==='COMPLETED');
   for(const ban of bans)p.reasons.push([ban.reason,ban.matchesSuspended?`Án ${ban.matchesSuspended} trận`:null,ban.matchId?`Trận phát sinh: ${ban.matchId}`:null,ban.scopeStage?`Phạm vi: ${ban.scopeStage}`:'Phạm vi: giải đấu'].filter(Boolean).join(' · '));
  }}
  catch(error){if(error instanceof Error&&'code' in error&&String(error.code).startsWith('DISCIPLINE_')){p.eligible=false;p.reasons.push(error.message);}else throw error;}
 }));return roster;
}
function teamInMatch(match:any,teamId:string){if(![match.home_team_id,match.away_team_id].includes(teamId))throw new AppError(403,"Đội không tham gia trận này.","SQUAD_TEAM_MISMATCH");}
function beforeMatch(match:any){if(!["SCHEDULED","LINEUP_CONFIRMED"].includes(match.status))throw new AppError(409,"Trạng thái trận không cho phép chỉnh đội hình trước trận. Trong trận phải dùng sự kiện phù hợp.","SQUAD_MATCH_LOCKED");}
export function assertSquadTimeWindow(effectiveNow:number,kickoff:number,squad:{status:string;submittedAt:string|null;responseChoice?:MatchSquad["responseChoice"]},values:{lineupEditMinutes?:number|null;lineupSubmissionMinutes?:number|null},submit:boolean,confirm:boolean,lateSubmissionGrant=false){
 void confirm;
 if(!Number.isFinite(kickoff))throw new AppError(409,"Lịch thi đấu chưa có thời gian hợp lệ.","SQUAD_SCHEDULE_INVALID");
 const preparationMinutes=values.lineupEditMinutes??values.lineupSubmissionMinutes;
 if(typeof preparationMinutes!=="number")throw new AppError(409,"Điều lệ chưa xác định mốc chuẩn bị đội hình.","SQUAD_PREPARATION_RULE_MISSING");
 const preparationStarted=effectiveNow>=kickoff-preparationMinutes*60000;
 if(effectiveNow>=kickoff)throw new AppError(409,"Đã đến giờ thi đấu; mọi quyền gửi và chỉnh sửa đội hình đã khóa.","SQUAD_MATCH_LOCKED");
 const correctionRequested=squad.status==="CHANGES_REQUESTED"&&squad.submittedAt!==null&&!["KEEP_SHORT","KEEP_WAIT"].includes(squad.responseChoice??"");
 if(preparationStarted&&!correctionRequested&&!lateSubmissionGrant)throw new AppError(409,"Đã vào thời gian chuẩn bị trận. Đội hình đã chốt; chỉ gửi bổ sung theo yêu cầu của trọng tài hoặc điều chỉnh đội hình đã gửi khi được yêu cầu.","SQUAD_PREPARATION_LOCKED");
 if(preparationStarted&&correctionRequested&&!submit)throw new AppError(409,"Trong thời gian chuẩn bị, hãy gửi lại đội hình điều chỉnh để trọng tài kiểm tra; không lưu nháp.","SQUAD_PREPARATION_SUBMIT_REQUIRED");
 if(preparationStarted&&lateSubmissionGrant&&!submit)throw new AppError(409,"Quyền bổ sung chỉ được sử dụng khi gửi đội hình hợp lệ thành công.","SQUAD_SUPPLEMENTAL_SUBMIT_REQUIRED");
 if(!preparationStarted&&submit&&!squad.submittedAt&&typeof values.lineupSubmissionMinutes==="number"&&effectiveNow>kickoff-values.lineupSubmissionMinutes*60000)throw new AppError(409,"Đã qua hạn nộp đội hình lần đầu theo điều lệ. Chờ trọng tài yêu cầu nộp bổ sung.","SQUAD_DEADLINE_PASSED");
 if(!preparationStarted&&typeof values.lineupEditMinutes==="number"&&effectiveNow>kickoff-values.lineupEditMinutes*60000)throw new AppError(409,"Đã qua hạn cập nhật đội hình theo điều lệ. Cần xử lý theo thẩm quyền thay đổi sát giờ, không tự bỏ hạn.","SQUAD_DEADLINE_PASSED");
}
export async function readTeamSquad(match:any,teamId:string,q:SquadQuery=getPool(),rules?:EffectiveMatchRules){
 teamInMatch(match,teamId);const [record,entries,roster,effective,lateRequest]=await Promise.all([squadRecord(q,match.id,teamId),squadEntries(q,match.id,teamId),matchRoster(match.tournament_id,teamId,match.id,q),rules??getEffectiveMatchRules(match.id,q),q.query("SELECT id,status,requested_at,deadline_at,completed_at,completed_revision,reason FROM match_squad_late_submission_requests WHERE match_id=$1 AND team_id=$2",[match.id,teamId])]);
 const issues=record?.submitted_at?validateSquad(entries,roster,effective):[];
 if(record?.status!=="SUBMITTED")issues.push({code:"SQUAD_NOT_SUBMITTED",message:"Đội trưởng chưa gửi đội hình hiện hành."});
 if(record?.status==="SUBMITTED"&&(record.roster_revision!==roster.revision||record.rules_revision!==signature(effective)))issues.push({code:"SQUAD_SOURCE_CHANGED",message:"Roster hoặc quy tắc áp dụng đã thay đổi; cần kiểm tra và gửi lại đội hình."});
 const checks=(await q.query("SELECT player_id,status,reason,checked_by,checked_at FROM match_player_field_checks WHERE match_id=$1 AND team_id=$2",[match.id,teamId])).rows.map(r=>({playerId:r.player_id,status:r.status,reason:r.reason,checkedBy:r.checked_by,checkedAt:r.checked_at.toISOString()})) as FieldCheck[];
 const request=lateRequest.rows[0];
 const squad:MatchSquad={matchId:match.id,teamId,revision:record?.revision??0,status:record?.status??"DRAFT",submittedAt:record?.submitted_at?.toISOString()??null,reviewedAt:record?.reviewed_at?.toISOString()??null,reviewedBy:record?.reviewed_by??null,note:record?.note??null,rosterRevision:record?.roster_revision??null,entries,fieldChecks:checks,responseChoice:record?.response_choice??null,lockedAt:record?.locked_at?.toISOString()??null,lateSubmissionRequest:request?{id:request.id,status:request.status,requestedAt:request.requested_at.toISOString(),deadlineAt:request.deadline_at.toISOString(),completedAt:request.completed_at?.toISOString()??null,completedRevision:request.completed_revision??null,reason:request.reason??null}:null,issues,valid:!issues.length};
 return {squad,roster,rules:effective};
}
export async function preparation(matchId:string,q:SquadQuery=getPool()):Promise<MatchPreparation>{
 const m=(await q.query("SELECT * FROM matches WHERE id=$1",[matchId])).rows[0];if(!m)throw new AppError(404,"Không tìm thấy trận.","MATCH_NOT_FOUND");
 const rules=await getEffectiveMatchRules(matchId,q),squads=await Promise.all([m.home_team_id,m.away_team_id].filter(Boolean).map(async id=>(await readTeamSquad(m,id,q,rules)).squad));
 const issues=(await q.query("SELECT id,match_id,team_id,kind,description,evidence,resolved_at,resolution,created_at FROM match_preparation_issues WHERE match_id=$1 ORDER BY created_at DESC",[matchId])).rows.map(r=>({id:r.id,matchId:r.match_id,teamId:r.team_id,kind:r.kind,description:r.description,resolvedAt:r.resolved_at?.toISOString()??null,resolution:r.resolution,createdAt:r.created_at.toISOString(),requiresAdministrativeDecision:r.evidence?.rule==="QD11"})) as PreparationIssue[];
 const lineupNoShowCases=(await q.query("SELECT id,evidence,created_at FROM match_administrative_cases WHERE match_id=$1 AND kind='LINEUP_NOT_SUBMITTED' ORDER BY created_at DESC",[matchId])).rows.map(row=>{let evidence:{rule?:string;teamId?:string};try{evidence=JSON.parse(row.evidence) as {rule?:string;teamId?:string};}catch{throw new AppError(500,"Hồ sơ chưa nộp đội hình có chứng cứ không đọc được.","LINEUP_NO_SHOW_EVIDENCE_INVALID");}if(evidence.rule!=="LINEUP_NOT_SUBMITTED"||typeof evidence.teamId!=="string")throw new AppError(500,"Hồ sơ chưa nộp đội hình thiếu thông tin đội.","LINEUP_NO_SHOW_EVIDENCE_INVALID");return {id:row.id,teamId:evidence.teamId,createdAt:row.created_at.toISOString()};});
 const ready=squads.length===2&&squads.every(s=>s.valid&&s.reviewedAt!==null)&&!issues.some(i=>!i.resolvedAt);
 return {squads,issues,lineupNoShowCases,ready,inconsistent:m.status==="LINEUP_CONFIRMED"&&!ready};
}
async function assertFieldCheckWindow(matchId:string,q:SquadQuery){
 const schedule=await readOperationSchedule(matchId);
 const kickoff=Date.parse(schedule?.schedule.scheduledDate??"");
 const rules=await getEffectiveMatchRules(matchId,q);
 const minutes=rules.rules.values.lineupEditMinutes??rules.rules.values.lineupSubmissionMinutes;
 const now=(await matchOperationNow(matchId,q)).getTime();
 if(!Number.isFinite(kickoff)||typeof minutes!=="number")throw new AppError(409,"Chưa có lịch hoặc mốc chuẩn bị hợp lệ.","SQUAD_PREPARATION_RULE_MISSING");
 if(now<kickoff-minutes*60000)throw new AppError(409,"Chưa đến thời gian kiểm tra thực tế tại sân.","SQUAD_FIELD_CHECK_NOT_OPEN");
 return {now,kickoff,rules};
}
export async function checkFieldPlayer(matchId:string,teamId:string,playerId:string,actorId:string,status:string,reason:unknown){
 if(!["PRESENT_VALID","ABSENT","MISMATCH","INELIGIBLE"].includes(status))throw new AppError(400,"Trạng thái kiểm tra không hợp lệ.","FIELD_CHECK_INVALID");
 if(status!=="PRESENT_VALID"&&(typeof reason!=="string"||!reason.trim()||reason.length>500))throw new AppError(400,"Cần ghi rõ vấn đề của cầu thủ.","FIELD_CHECK_REASON_REQUIRED");
 return squadTransaction(matchId,async(c,m)=>{
  teamInMatch(m,teamId);beforeMatch(m);
  const {now,kickoff}=await assertFieldCheckWindow(matchId,c);
  if(now>=kickoff+15*60000)throw new AppError(409,"Đã hết thời gian chờ; kết quả kiểm tra tại hạn QĐ11 không thể thay đổi.","FIELD_CHECK_WAIT_EXPIRED");
  const {squad,roster}=await readTeamSquad(m,teamId,c);
  if(!squad.submittedAt||!squad.entries.some(e=>e.playerId===playerId))throw new AppError(409,"Cầu thủ chưa có trong đội hình đã gửi.","FIELD_CHECK_PLAYER_NOT_IN_SQUAD");
  if(status==='PRESENT_VALID'&&!roster.players.some(player=>player.id===playerId&&player.eligible))throw new AppError(409,"Cầu thủ không đủ điều kiện thi đấu; không thể xác nhận có mặt hợp lệ.","FIELD_CHECK_PLAYER_INELIGIBLE");
  await c.query(`INSERT INTO match_player_field_checks(match_id,team_id,player_id,status,reason,checked_by) VALUES($1,$2,$3,$4,$5,$6)
   ON CONFLICT(match_id,team_id,player_id) DO UPDATE SET status=EXCLUDED.status,reason=EXCLUDED.reason,checked_by=EXCLUDED.checked_by,checked_at=NOW()`,[matchId,teamId,playerId,status,status==="PRESENT_VALID"?null:(reason as string).trim(),actorId]);
  await c.query("UPDATE match_squads SET reviewed_by=NULL,reviewed_at=NULL WHERE match_id=$1 AND team_id=$2",[matchId,teamId]);
  if(m.status==="LINEUP_CONFIRMED")await c.query("UPDATE matches SET status='SCHEDULED',updated_at=NOW() WHERE id=$1",[matchId]);
  await squadHistory(c,matchId,teamId,squad.revision,"FIELD_CHECK",actorId,status,{playerId,status,reason});
  await publishMatchUpdate(c,matchId,"match.lineup.changed");
  return {updated:true};
 });
}
export async function saveSquad(matchId:string,teamId:string,actorId:string,input:{entries:unknown;expectedRevision:unknown;submit?:boolean;append?:boolean;confirm?:boolean}){
 const expected=revision(input.expectedRevision);
 const result=await withOperationScheduleLock(matchId,async context=>squadTransaction(matchId,async(c,m)=>{
  teamInMatch(m,teamId);beforeMatch(m);if(m.status==="LINEUP_CONFIRMED")throw new AppError(409,"Trận đã sẵn sàng. Cần người có thẩm quyền mở lại chuẩn bị trước khi sửa.","SQUAD_MATCH_LOCKED");
  const draw=await getPublishedDraw(m.tournament_id),fixture=await c.query("SELECT 1 FROM match_fixture_generations WHERE draw_version_id=$1 AND stage=$2 AND publication_status='PUBLISHED'",[m.draw_version_id,m.stage]);
  if(draw.id!==m.draw_version_id||!fixture.rowCount)throw new AppError(409,"Trận không thuộc sơ đồ chính thức hiện hành.","SQUAD_FIXTURE_REQUIRED");
  const tour=await getTournamentScheduleSettings(m.tournament_id);if(!["PREPARING","IN_PROGRESS"].includes(tour.status))throw new AppError(409,"Giải chưa cho phép chuẩn bị đội hình.","SQUAD_TOURNAMENT_STATE");
  const {squad,roster,rules}=await readTeamSquad(m,teamId,c);if(squad.revision!==expected)throw new AppError(409,"Đội hình đã thay đổi ở thiết bị khác. Hãy tải lại trước khi lưu.","SQUAD_VERSION_CONFLICT");
  if(squad.lockedAt)throw new AppError(409,"Đội trưởng đã cam kết giữ nguyên đội hình; danh sách đã khóa.","SQUAD_CAPTAIN_COMMITTED");
  if(roster.captainId!==actorId)throw new AppError(403,"Bạn không còn là người đại diện hiện tại của đội.","SQUAD_CAPTAIN_CHANGED");
  const v=rules.rules.values,submit=input.submit===true||input.confirm===true;
  const effectiveNow=(await matchOperationNow(matchId,c)).getTime();
  if(squad.submittedAt&&!submit)throw new AppError(409,"Không thể thay thế đội hình đã gửi bằng bản nháp. Hãy gửi cập nhật hợp lệ để lưu phiên bản mới.","SQUAD_SUBMITTED_DRAFT_LOCKED");
  const preparationMinutes=v.lineupEditMinutes??v.lineupSubmissionMinutes;
  const lateSubmissionGrant=!squad.submittedAt&&squad.lateSubmissionRequest?.status==="OPEN"&&effectiveNow<Date.parse(squad.lateSubmissionRequest.deadlineAt);
  assertSquadTimeWindow(effectiveNow,Date.parse(context.schedule.scheduledDate),squad,v,submit,input.confirm===true,lateSubmissionGrant);
  if(lateSubmissionGrant&&!submit)throw new AppError(409,"Quyền bổ sung chỉ được sử dụng khi gửi đội hình hợp lệ thành công.","SQUAD_SUPPLEMENTAL_SUBMIT_REQUIRED");
  const parsed=input.confirm?squad.entries:parseSquadEntries(input.entries),entries=input.append?[...squad.entries,...parsed]:parsed,issues=validateSquad(entries,roster,rules,submit);
  if(issues.length)throw new AppError(409,"Đội hình chưa hợp lệ.","SQUAD_INVALID",{issues});
  if(lateSubmissionGrant){
   const consumed=await c.query("UPDATE match_squad_late_submission_requests SET status='COMPLETED',completed_at=NOW(),completed_revision=$2 WHERE id=$1 AND status='OPEN' AND deadline_at>$3 RETURNING id",[squad.lateSubmissionRequest!.id,expected+1,new Date(effectiveNow)]);
   if(!consumed.rowCount)throw new AppError(409,"Quyền nộp bổ sung đã hết hạn hoặc đã được sử dụng.","SQUAD_SUPPLEMENTAL_GRANT_CONFLICT");
  }
  await replaceSquadEntries(c,matchId,teamId,entries,submit?actorId:null);
  await c.query(`INSERT INTO match_squads(match_id,team_id,revision,status,submitted_by,submitted_at,roster_revision,rules_revision)
   VALUES($1,$2,$3,$4,$5,CASE WHEN $5::uuid IS NULL THEN NULL ELSE NOW() END,$6,$7)
   ON CONFLICT(match_id,team_id) DO UPDATE SET revision=EXCLUDED.revision,status=EXCLUDED.status,submitted_by=EXCLUDED.submitted_by,submitted_at=EXCLUDED.submitted_at,
    reviewed_by=NULL,reviewed_at=NULL,response_choice=NULL,response_at=NULL,roster_revision=EXCLUDED.roster_revision,rules_revision=EXCLUDED.rules_revision,updated_at=NOW()`,[matchId,teamId,expected+1,submit?"SUBMITTED":"DRAFT",submit?actorId:null,roster.revision,signature(rules)]);
  await squadHistory(c,matchId,teamId,expected+1,lateSubmissionGrant?"LATE_SUBMISSION_COMPLETED":submit?"SUBMITTED":"DRAFT_SAVED",actorId,null,{before:squad,entries,rosterRevision:roster.revision,rulesRevision:signature(rules),lateSubmissionRequestId:lateSubmissionGrant?squad.lateSubmissionRequest!.id:null});
  await publishMatchUpdate(c,matchId,"match.lineup.changed");return {revision:expected+1,tournamentId:m.tournament_id};
 }));
 const notificationFailures=input.submit===true||input.confirm===true?await notifyMatchReferees(matchId,result.tournamentId,"Đội trưởng đã gửi hoặc cập nhật đội hình",`Trận ${matchId}: đội ${teamId} đã gửi phiên bản ${result.revision}; vui lòng kiểm tra phiên bản mới nhất.`,`squad-submit:${matchId}:${teamId}:${result.revision}`):[];
 return {...result,notificationFailures};
}
export async function requestLateSubmission(matchId:string,teamId:string,actorId:string,expectedInput:unknown,note:string){
 const expected=revision(expectedInput);
 if(note.length>1000)throw new AppError(400,"Ghi chú bổ sung tối đa 1000 ký tự.","SQUAD_INVALID");
 const result=await withOperationScheduleLock(matchId,async context=>squadTransaction(matchId,async(c,m)=>{
  teamInMatch(m,teamId);beforeMatch(m);
  if(context.schedule.status!=="PUBLISHED")throw new AppError(409,"Cần lịch thi đấu chính thức đã công bố.","SQUAD_SCHEDULE_INVALID");
  const {squad,roster,rules}=await readTeamSquad(m,teamId,c);
  if(squad.revision!==expected)throw new AppError(409,"Đội hình vừa thay đổi. Tải lại trước khi yêu cầu nộp bổ sung.","SQUAD_VERSION_CONFLICT");
  if(roster.captainId==null)throw new AppError(409,"Đội chưa có đội trưởng nhận thông báo.","SQUAD_CAPTAIN_REQUIRED");
  if(squad.submittedAt)throw new AppError(409,"Đội đã từng gửi đội hình hợp lệ; hãy dùng yêu cầu điều chỉnh.","SQUAD_ALREADY_SUBMITTED");
  const kickoff=Date.parse(context.schedule.scheduledDate),now=(await matchOperationNow(matchId,c)).getTime();
  const preparationMinutes=rules.rules.values.lineupEditMinutes??rules.rules.values.lineupSubmissionMinutes;
  if(!Number.isFinite(kickoff)||typeof preparationMinutes!=="number")throw new AppError(409,"Điều lệ chưa xác định mốc chuẩn bị đội hình.","SQUAD_PREPARATION_RULE_MISSING");
  if(now<kickoff-preparationMinutes*60000)throw new AppError(409,"Chưa đến thời gian chuẩn bị để yêu cầu nộp bổ sung.","SQUAD_PREPARATION_NOT_OPEN");
  if(now>=kickoff)throw new AppError(409,"Đã đến giờ thi đấu; không thể cấp quyền nộp bổ sung.","SQUAD_MATCH_LOCKED");
  const prior=await c.query("SELECT id FROM match_squad_late_submission_requests WHERE match_id=$1 AND team_id=$2",[matchId,teamId]);
  if(prior.rowCount)throw new AppError(409,"Đội đã được cấp quyền nộp bổ sung cho trận này.","SQUAD_SUPPLEMENTAL_REQUEST_USED");
  const inserted=await c.query("INSERT INTO match_squad_late_submission_requests(match_id,team_id,status,requested_by,reason,deadline_at) VALUES($1,$2,'OPEN',$3,$4,$5) RETURNING id,requested_at,deadline_at",[matchId,teamId,actorId,note.trim()||null,new Date(kickoff)]);
  const request=inserted.rows[0];
  await squadHistory(c,matchId,teamId,squad.revision,"LATE_SUBMISSION_REQUESTED",actorId,note.trim()||null,{requestId:request.id,deadlineAt:request.deadline_at.toISOString(),firstSubmissionDeadlineMinutes:rules.rules.values.lineupSubmissionMinutes??preparationMinutes});
  await publishMatchUpdate(c,matchId,"match.lineup.changed");
  return {id:request.id,revision:squad.revision,deadlineAt:request.deadline_at.toISOString(),tournamentId:m.tournament_id};
 }));
 const notificationFailures=await notifyMatchCaptains([teamId],matchId,result.tournamentId,"Trọng tài yêu cầu nộp bổ sung đội hình",`Trận ${matchId}: bạn chưa gửi đội hình đúng thời hạn. Hãy gửi đội hình hợp lệ trước ${new Date(result.deadlineAt).toLocaleString("vi-VN")}. Quyền gửi bổ sung chỉ dùng thành công một lần.`,`late-lineup:${result.id}`);
 return {...result,notificationFailures};
}
export async function reviewSquad(matchId:string,teamId:string,actorId:string,expectedInput:unknown,approve:boolean,note:string){
 if(note.length>2000)throw new AppError(400,"Nội dung kiểm tra tối đa 2000 ký tự.","SQUAD_INVALID");
 const expected=revision(expectedInput);
  const result=await squadTransaction(matchId,async(c,m)=>{teamInMatch(m,teamId);beforeMatch(m);const {now,kickoff,rules}=await assertFieldCheckWindow(matchId,c);    const {squad,roster}=await readTeamSquad(m,teamId,c);if(squad.revision!==expected)throw new AppError(409,"Đội hình vừa thay đổi.","SQUAD_VERSION_CONFLICT");
  const checks=squad.fieldChecks??[];
  if(approve&&!squad.valid)throw new AppError(409,"Đội trưởng chưa gửi đội hình hợp lệ.","SQUAD_INVALID",{issues:squad.issues});
  if(approve){
   const starters=squad.entries.filter(e=>e.isStarting);
   if(squad.entries.some(e=>!checks.some(check=>check.playerId===e.playerId)))throw new AppError(409,"Cần kiểm tra từng cầu thủ trong danh sách tại sân trước khi xác nhận.","FIELD_CHECK_INCOMPLETE");
   const present=starters.filter(e=>checks.some(check=>check.playerId===e.playerId&&check.status==="PRESENT_VALID"));
   if(present.length<Number(rules.rules.values.minimumPlayers))throw new AppError(409,"Cầu thủ có mặt hợp lệ chưa đủ số lượng tối thiểu.","FIELD_CHECK_INSUFFICIENT");
   if(present.filter(e=>["GK","GOALKEEPER"].includes(e.position??"")).length!==Number(rules.rules.values.goalkeepers))throw new AppError(409,"Thủ môn xuất phát chưa được kiểm tra có mặt hợp lệ.","FIELD_CHECK_GOALKEEPER_REQUIRED");
   if(checks.some(check=>["MISMATCH","INELIGIBLE"].includes(check.status)))throw new AppError(409,"Còn vấn đề bắt buộc phải xử lý.","FIELD_CHECK_UNRESOLVED");
   if(now>=kickoff+15*60000)throw new AppError(409,"Đã hết thời gian chờ trước trận. Chuyển BTC xử lý.","FIELD_CHECK_WAIT_EXPIRED");
  }else if(now>=kickoff)throw new AppError(409,"Đã đến giờ thi đấu; không thể yêu cầu chỉnh sửa danh sách.","SQUAD_MATCH_LOCKED");
  const fieldProblems=(squad.fieldChecks??[]).filter(check=>check.status!=="PRESENT_VALID");
  if(!approve&&!fieldProblems.length)throw new AppError(409,"Cần ghi nhận vấn đề của ít nhất một cầu thủ tại sân trước khi gửi yêu cầu.","FIELD_CHECK_ISSUE_REQUIRED");
  if(!approve&&squad.status==="CHANGES_REQUESTED")throw new AppError(409,"Yêu cầu trước đó đang chờ đội trưởng phản hồi.","SQUAD_REQUEST_PENDING");
  const summary=fieldProblems.map(check=>{const entry=squad.entries.find(e=>e.playerId===check.playerId),player=roster.players.find(p=>p.id===check.playerId);return `Số ${entry?.jerseyNumber??"—"} – ${player?.fullName??"Cầu thủ trong hồ sơ"}: ${check.reason??check.status}`;});
  const presentCount=squad.entries.filter(entry=>checks.some(check=>check.playerId===entry.playerId&&check.status!=="ABSENT")).length;
  const eligibleCount=squad.entries.filter(entry=>checks.some(check=>check.playerId===entry.playerId&&check.status==="PRESENT_VALID")).length;
  const minimum=rules.rules.values.minimumPlayers;
  const requestNote=approve?note.trim():[
   ...summary,
   `Cầu thủ thực tế có mặt: ${presentCount}/${squad.entries.length}.`,
   `Cầu thủ đủ điều kiện: ${eligibleCount}.`,
   `Số lượng tối thiểu theo điều lệ: ${typeof minimum==="number"?minimum:"chưa xác định"}.`,
   `Hạn phản hồi: ${matchTimeLabel(kickoff)}.`,
   note.trim()?`Ghi chú bổ sung: ${note.trim()}`:""
  ].filter(Boolean).join("\n");
  if(!squad.revision)throw new AppError(409,"Chưa có bản đội hình để kiểm tra.","SQUAD_NOT_SUBMITTED");
  await c.query("UPDATE match_squads SET revision=revision+1,status=$3,reviewed_by=$4,reviewed_at=CASE WHEN $5 THEN NOW() ELSE NULL END,note=$6,response_choice=CASE WHEN $5 THEN response_choice ELSE NULL END,response_at=CASE WHEN $5 THEN response_at ELSE NULL END,locked_at=CASE WHEN $5 THEN locked_at ELSE NULL END,updated_at=NOW() WHERE match_id=$1 AND team_id=$2",[matchId,teamId,approve?"SUBMITTED":"CHANGES_REQUESTED",actorId,approve,requestNote||null]);
  if(approve&&m.status==="SCHEDULED"){
   const checked=await preparation(matchId,c);
   if(checked.ready){await c.query("UPDATE matches SET status='LINEUP_CONFIRMED',updated_at=NOW() WHERE id=$1",[matchId]);await squadHistory(c,matchId,null,0,"MATCH_READY",actorId,null,checked);}
  }
  if(!approve){await c.query("UPDATE lineups SET confirmed_by=NULL,confirmed_at=NULL WHERE match_id=$1 AND team_id=$2",[matchId,teamId]);if(m.status==="LINEUP_CONFIRMED")await c.query("UPDATE matches SET status='SCHEDULED',updated_at=NOW() WHERE id=$1",[matchId]);}
  await squadHistory(c,matchId,teamId,expected+1,approve?"REVIEWED":"CHANGES_REQUESTED",actorId,requestNote,squad);
   await publishMatchUpdate(c,matchId,"match.lineup.changed");return {revision:expected+1,tournamentId:m.tournament_id,requestNote};
 });
  const notificationFailures=!approve?await notifyMatchCaptains([teamId],matchId,result.tournamentId,"Trọng tài yêu cầu xử lý trước trận",`Trận ${matchId}: ${result.requestNote}. Mở Lịch của đội để phản hồi trước giờ thi đấu.`,`squad-change:${matchId}:${teamId}:${result.revision}`):[];
  return {revision:result.revision,notificationFailures};
}
export async function respondToFieldRequest(matchId:string,teamId:string,actorId:string,expectedInput:unknown,choice:string,accepted:boolean){
 if(!["ADJUSTING","KEEP"].includes(choice))throw new AppError(400,"Phương án phản hồi không hợp lệ.","SQUAD_RESPONSE_INVALID");
 const expected=revision(expectedInput);
 const result=await squadTransaction(matchId,async(c,m)=>{
  teamInMatch(m,teamId);beforeMatch(m);
  const {now,kickoff,rules}=await assertFieldCheckWindow(matchId,c);
  if(now>=kickoff)throw new AppError(409,"Đã đến giờ thi đấu; mọi quyền chỉnh sửa danh sách đã khóa.","SQUAD_MATCH_LOCKED");
  const {squad,roster}=await readTeamSquad(m,teamId,c,rules);
  if(roster.captainId!==actorId)throw new AppError(403,"Bạn không còn là đại diện đội.","SQUAD_CAPTAIN_CHANGED");
  if(squad.revision!==expected||squad.status!=="CHANGES_REQUESTED"||squad.lockedAt||squad.responseChoice)throw new AppError(409,"Yêu cầu đã thay đổi hoặc đã được phản hồi.","SQUAD_RESPONSE_CONFLICT");
  const checks=squad.fieldChecks??[];
  const mandatory=checks.some(check=>["MISMATCH","INELIGIBLE"].includes(check.status));
  let responseChoice:"ADJUSTING"|"KEEP_SHORT"|"KEEP_WAIT"="ADJUSTING";
  if(choice==="KEEP"){
   if(!accepted)throw new AppError(400,"Cần xác nhận cam kết giữ nguyên danh sách.","SQUAD_COMMITMENT_REQUIRED");
   if(validateSquad(squad.entries,roster,rules).length)throw new AppError(409,"Danh sách có cầu thủ hoặc thông tin không hợp lệ; cần điều chỉnh, không thể cam kết giữ nguyên.","SQUAD_MANDATORY_CORRECTION");
   if(mandatory)throw new AppError(409,"Có lỗi bắt buộc điều chỉnh, không thể giữ nguyên.","SQUAD_MANDATORY_CORRECTION");
   const starters=squad.entries.filter(e=>e.isStarting);
   if(starters.some(e=>!checks.some(check=>check.playerId===e.playerId)))throw new AppError(409,"Trọng tài chưa kiểm tra đủ cầu thủ xuất phát.","FIELD_CHECK_INCOMPLETE");
   const present=starters.filter(e=>checks.some(check=>check.playerId===e.playerId&&check.status==="PRESENT_VALID")).length;
   responseChoice=present>=Number(rules.rules.values.minimumPlayers)?"KEEP_SHORT":"KEEP_WAIT";
  }
  await c.query("UPDATE match_squads SET revision=revision+1,response_choice=$3,response_at=NOW(),locked_at=CASE WHEN $4 THEN NOW() ELSE NULL END,status=CASE WHEN $4 THEN 'SUBMITTED' ELSE status END,updated_at=NOW() WHERE match_id=$1 AND team_id=$2",[matchId,teamId,responseChoice,choice==="KEEP"]);
  await squadHistory(c,matchId,teamId,expected+1,"FIELD_RESPONSE",actorId,choice==="KEEP"?"Cam kết giữ nguyên danh sách":"Đang điều chỉnh đội hình",{choice:responseChoice,checks});
  await publishMatchUpdate(c,matchId,"match.lineup.changed");
  return {revision:expected+1,choice:responseChoice,tournamentId:m.tournament_id};
 });
 const notificationFailures=await notifyMatchReferees(matchId,result.tournamentId,"Đội trưởng đã phản hồi yêu cầu trước trận",`Đội ${teamId} đã chọn ${result.choice}. Mở trận để tiếp tục kiểm tra tại sân.`,`squad-response:${matchId}:${teamId}:${result.revision}`);
 return {...result,notificationFailures};
}
export async function preparationIssue(matchId:string,actorId:string,input:{teamId?:string;kind:string;description:string}){
 if(!["TEAM_ABSENT","INSUFFICIENT_PLAYERS","INELIGIBLE_PLAYER","VENUE_UNSAFE","OTHER"].includes(input.kind)||typeof input.description!=="string"||!input.description.trim()||input.description.length>2000)throw new AppError(400,"Cần loại vấn đề và nội dung cụ thể.","SQUAD_ISSUE_INVALID");
 return squadTransaction(matchId,async(c,m)=>{beforeMatch(m);if(input.teamId)teamInMatch(m,input.teamId);const r=await c.query("INSERT INTO match_preparation_issues(match_id,team_id,kind,description,created_by) VALUES($1,$2,$3,$4,$5) RETURNING id",[matchId,input.teamId??null,input.kind,input.description.trim(),actorId]);
  if(m.status==="LINEUP_CONFIRMED")await c.query("UPDATE matches SET status='SCHEDULED',updated_at=NOW() WHERE id=$1",[matchId]);await squadHistory(c,matchId,input.teamId??null,0,"ISSUE_REPORTED",actorId,input.description,{issueId:r.rows[0].id,kind:input.kind});await publishMatchUpdate(c,matchId,"match.lineup.changed");return r.rows[0];});
}
export async function reportQd11Evidence(matchId:string,teamId:string,actorId:string){
 const result=await squadTransaction(matchId,async(c,m)=>{
  teamInMatch(m,teamId);beforeMatch(m);
  const {now,kickoff,rules}=await assertFieldCheckWindow(matchId,c);
  const deadline=kickoff+15*60000;
  if(now<deadline)throw new AppError(409,"Chưa hết thời gian chờ 15 phút kể từ giờ thi đấu.","QD11_WAIT_ACTIVE");
  const {squad,roster}=await readTeamSquad(m,teamId,c,rules);
  if(!squad.submittedAt)throw new AppError(409,"Đội chưa từng gửi đội hình; không được suy diễn vi phạm QĐ11.","QD11_SQUAD_REQUIRED");
  const starters=squad.entries.filter(e=>e.isStarting),checks=squad.fieldChecks??[];
  if(starters.some(e=>!checks.some(check=>check.playerId===e.playerId&&Date.parse(check.checkedAt)<=deadline)))throw new AppError(409,"Chưa đủ dữ liệu kiểm tra thực tế tại thời điểm hết hạn; ghi nhận sự việc khác để BTC xử lý.","QD11_EVIDENCE_INCOMPLETE");
  if(checks.some(check=>["MISMATCH","INELIGIBLE"].includes(check.status)))throw new AppError(409,"Có vi phạm khác ngoài thiếu quân số; chuyển BTC theo đúng nguyên nhân.","QD11_OTHER_VIOLATION");
  const present=starters.filter(e=>checks.some(check=>check.playerId===e.playerId&&check.status==="PRESENT_VALID"));
  const minimum=rules.rules.values.minimumPlayers;
  if(typeof minimum!=="number"||present.length>=minimum)throw new AppError(409,"Đội không thiếu số cầu thủ tối thiểu theo QĐ11.","QD11_NOT_APPLICABLE");
  const existing=await c.query("SELECT id,description,evidence FROM match_preparation_issues WHERE match_id=$1 AND team_id=$2 AND kind='INSUFFICIENT_PLAYERS' AND evidence->>'rule'='QD11' LIMIT 1",[matchId,teamId]);
  const ensureAdministrativeCase=async(issueId:string,snapshot:unknown,issueDescription:string)=>{
   const marker=`%"preparationIssueId":"${issueId}"%`;
   const prior=await c.query("SELECT id FROM match_administrative_cases WHERE match_id=$1 AND kind='INSUFFICIENT_PLAYERS' AND evidence LIKE $2 LIMIT 1",[matchId,marker]);
   if(prior.rowCount)return {id:prior.rows[0].id as string,created:false};
   const caseEvidence=JSON.stringify({rule:"QD11",preparationIssueId:issueId,snapshot});
   const createdCase=await c.query("INSERT INTO match_administrative_cases(match_id,kind,description,evidence,reported_by) VALUES($1,'INSUFFICIENT_PLAYERS',$2,$3,$4) RETURNING id",[matchId,issueDescription,caseEvidence,actorId]);
   return {id:createdCase.rows[0].id as string,created:true};
  };
  if(existing.rowCount){
   const administrativeCase=await ensureAdministrativeCase(existing.rows[0].id,existing.rows[0].evidence,existing.rows[0].description);
   if(administrativeCase.created)await publishMatchUpdate(c,matchId,"match.lineup.changed");
   return {id:existing.rows[0].id,administrativeCaseId:administrativeCase.id,tournamentId:m.tournament_id,created:false};
  }
  const absent=starters.filter(e=>checks.some(check=>check.playerId===e.playerId&&check.status==="ABSENT"));
  const starterEvidence=starters.map(entry=>{
   const check=checks.find(item=>item.playerId===entry.playerId),player=roster.players.find(item=>item.id===entry.playerId);
   return {playerId:entry.playerId,jerseyNumber:entry.jerseyNumber,fullName:player?.fullName??"Cầu thủ trong hồ sơ",status:check?.status??"UNCHECKED",reason:check?.reason??null,checkedBy:check?.checkedBy??null,checkedAt:check?.checkedAt??null};
  });
  const evidence={rule:"QD11",kickoff:new Date(kickoff).toISOString(),deadline:new Date(deadline).toISOString(),reportedAt:new Date(now).toISOString(),teamId,registered:roster.players.length,starting:starters.length,present:present.length,minimum,absentPlayerIds:absent.map(e=>e.playerId),players:starterEvidence,squadRevision:squad.revision};
  const description=`QĐ11: tại hạn ${new Date(deadline).toISOString()}, đội có ${present.length}/${minimum} cầu thủ xuất phát được kiểm tra có mặt hợp lệ; thiếu ${minimum-present.length}. Trọng tài chuyển BTC quyết định theo điều lệ.`;
  const inserted=await c.query("INSERT INTO match_preparation_issues(match_id,team_id,kind,description,created_by,evidence) VALUES($1,$2,'INSUFFICIENT_PLAYERS',$3,$4,$5::jsonb) RETURNING id",[matchId,teamId,description,actorId,JSON.stringify(evidence)]);
  const administrativeCase=await ensureAdministrativeCase(inserted.rows[0].id,evidence,description);
  await squadHistory(c,matchId,teamId,squad.revision,"QD11_REPORTED",actorId,description,evidence);
  await publishMatchUpdate(c,matchId,"match.lineup.changed");
  return {id:inserted.rows[0].id,administrativeCaseId:administrativeCase.id,tournamentId:m.tournament_id,created:true};
 });
 if(result.created)await notifyMatchCaptains([teamId],matchId,result.tournamentId,"Đã chuyển sự việc QĐ11 cho BTC",`Trận ${matchId}: trọng tài ghi nhận thiếu cầu thủ tối thiểu sau 15 phút và chuyển BTC xử lý.`,`qd11:${matchId}:${teamId}`);
 return result;
}
export async function organizerPreparation(matchId:string,actorId:string,input:{action:string;issueId?:string;reason:string}){
 if(typeof input.reason!=="string"||!input.reason.trim()||input.reason.length>2000)throw new AppError(400,"Cần lý do xử lý có thẩm quyền.","SQUAD_REASON_REQUIRED");
 return withOperationScheduleLock(matchId,()=>squadTransaction(matchId,async(c,m)=>{beforeMatch(m);
  const before={matchStatus:m.status,squads:(await c.query("SELECT * FROM match_squads WHERE match_id=$1",[matchId])).rows,lineups:(await c.query("SELECT * FROM lineups WHERE match_id=$1",[matchId])).rows};
  if(input.action==="RESOLVE_ISSUE"){const issue=await c.query("SELECT evidence FROM match_preparation_issues WHERE id=$1 AND match_id=$2 AND resolved_at IS NULL FOR UPDATE",[input.issueId,matchId]);if(!issue.rowCount)throw new AppError(409,"Vấn đề không tồn tại hoặc đã được xử lý.","SQUAD_ISSUE_CONFLICT");if(issue.rows[0].evidence?.rule==="QD11")throw new AppError(409,"Sự việc QĐ11 phải được BTC xử lý qua Bước 7 · Sự cố & quyết định để lưu quyết định có audit.","QD11_ADMIN_DECISION_REQUIRED");const r=await c.query("UPDATE match_preparation_issues SET resolved_by=$3,resolved_at=NOW(),resolution=$4 WHERE id=$1 AND match_id=$2 AND resolved_at IS NULL RETURNING id",[input.issueId,matchId,actorId,input.reason]);if(!r.rowCount)throw new AppError(409,"Vấn đề không tồn tại hoặc đã được xử lý.","SQUAD_ISSUE_CONFLICT");}
  else if(input.action==="REOPEN"){const clock=await c.query("SELECT phase FROM match_clock_states WHERE match_id=$1",[matchId]);if(clock.rows.some(r=>r.phase!=="NOT_STARTED")||(await c.query("SELECT 1 FROM match_events WHERE match_id=$1 LIMIT 1",[matchId])).rowCount)throw new AppError(409,"Trận đã có dữ liệu thi đấu, không thể mở lại bằng quy trình trước trận.","SQUAD_MATCH_LOCKED");
   await c.query("UPDATE matches SET status='SCHEDULED',updated_at=NOW() WHERE id=$1",[matchId]);await c.query("UPDATE match_squads SET status='CHANGES_REQUESTED',reviewed_at=NULL,reviewed_by=NULL,revision=revision+1,note=$2 WHERE match_id=$1",[matchId,input.reason]);await c.query("UPDATE lineups SET confirmed_by=NULL,confirmed_at=NULL WHERE match_id=$1",[matchId]);
  }else throw new AppError(400,"Thao tác không hợp lệ.","SQUAD_INVALID");
  await squadHistory(c,matchId,null,0,input.action,actorId,input.reason,{before,input});await publishMatchUpdate(c,matchId,"match.lineup.changed");return {updated:true};
 }));
}
export async function confirmPreparedMatch(matchId:string,actorId:string){
 return squadTransaction(matchId,async(c,m)=>{
  if(m.status!=="SCHEDULED")throw new AppError(409,"Chỉ xác nhận chuẩn bị khi trận đang chờ thi đấu.","MATCH_LINEUPS_NOT_READY");
  const checked=await preparation(matchId,c);
  if(!checked.ready)throw new AppError(409,"Hai đội cần gửi đội hình hợp lệ, được trọng tài kiểm tra và xử lý các vấn đề trước trận.","MATCH_LINEUPS_NOT_READY",{preparation:checked});
  await c.query("UPDATE matches SET status='LINEUP_CONFIRMED',updated_at=NOW() WHERE id=$1",[matchId]);
  await squadHistory(c,matchId,null,0,"MATCH_READY",actorId,null,checked);
  await publishMatchUpdate(c,matchId,"match.status.changed");
 });
}
