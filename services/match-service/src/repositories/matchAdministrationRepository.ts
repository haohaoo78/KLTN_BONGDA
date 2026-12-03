import { matchTimeLabel } from '../lib/matchTimeLabel';
import { createHash, randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { getPool } from '../lib/db';
import { AppError } from '../lib/errors';
import { freezeMatchClock } from './matchClockRepository';
import { publishMatchUpdate } from '../realtime/matchRealtime';
import { getEffectiveMatchRules, assertResultRulePolicy } from '../services/matchOperationRulesService';
import { stageOutcome } from './matchOutcomeRepository';
import { advanceApprovedKnockoutWinner, recalculateStandings, recordForfeitResult } from './matchRepository';
import { matchOperationNow } from '../services/matchOperationTime';
import { readOperationSchedule,withOperationScheduleLock,type OperationScheduleContext } from '../scheduling/repositories/matchOperationReadinessRepository';
import { crewReadiness } from '../services/matchOperationReadinessService';
import { notifyMatchCaptains } from '../services/matchPreparationNotification';
import { enqueueCaseWorkflow } from '../services/matchCaseWorkflow';

export const incidentKinds=['LATE_ARRIVAL','TEAM_ABSENT','INSUFFICIENT_PLAYERS','LINEUP_NOT_SUBMITTED','WITHDRAWAL','WEATHER','VENUE_UNSAFE','SECURITY','REGULATION_VIOLATION','OTHER'] as const;
export type AdministrationAction='POSTPONE'|'SUSPEND'|'CANCEL'|'CONTINUE'|'REPLAY'|'RECOGNIZE'|'FORFEIT'|'REQUEST_EVIDENCE'|'DISMISS';
type Row=Record<string,any>;
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
function qd11Evidence(value:unknown):{preparationIssueId:string;teamId:string}|null{
 if(typeof value!=='string'||!value.includes('"rule":"QD11"'))return null;
 let parsed:unknown;
 try{parsed=JSON.parse(value);}catch{return null;}
 if(!parsed||typeof parsed!=='object')return null;
 const evidence=parsed as Row;
 const snapshot=evidence.snapshot;
 if(!snapshot||typeof snapshot!=='object')return null;
 const teamId=(snapshot as Row).teamId;
 return evidence.rule==='QD11'&&(snapshot as Row).rule==='QD11'&&uuid(evidence.preparationIssueId)&&uuid(teamId)?{preparationIssueId:evidence.preparationIssueId,teamId}:null;
}
function noShowEvidence(value:unknown):{teamId:string;bothTeamsUnsubmitted:boolean}|null{
 if(typeof value!=='string'||!value.includes('"rule":"LINEUP_NOT_SUBMITTED"'))return null;
 try{const parsed=JSON.parse(value) as Row;return parsed.rule==='LINEUP_NOT_SUBMITTED'&&uuid(parsed.teamId)&&typeof parsed.bothTeamsUnsubmitted==='boolean'?{teamId:parsed.teamId,bothTeamsUnsubmitted:parsed.bothTeamsUnsubmitted}:null;}catch{return null;}
}
function incidentTeamId(value:unknown):string|null{
 if(typeof value!=='string')return null;
 try{const parsed=JSON.parse(value) as Row,snapshot=parsed.snapshot&&typeof parsed.snapshot==='object'?parsed.snapshot as Row:null,id=parsed.teamId??snapshot?.teamId;return uuid(id)?id:null;}catch{return null;}
}
export function lineupNoShowForfeitPolicyReady(rules:Awaited<ReturnType<typeof getEffectiveMatchRules>>){
 return rules.supplement?.status==='PUBLISHED'&&rules.rules.values.noLineupForfeitPolicy==='FORFEIT_0_3';
}
export function forfeitIncidentEligible(kind:string){
 return ['LATE_ARRIVAL','TEAM_ABSENT','INSUFFICIENT_PLAYERS','LINEUP_NOT_SUBMITTED','WITHDRAWAL'].includes(kind);
}
export function actionPolicyReady(action:AdministrationAction,rules:Awaited<ReturnType<typeof getEffectiveMatchRules>>){
 const values=rules.rules.values,declared=(key:string)=>typeof values[key]==='string'&&String(values[key]).trim().length>0;
 if(['POSTPONE','SUSPEND','CONTINUE','REPLAY'].includes(action))return declared('matchInterruptionPolicy');
 if(action==='CANCEL')return declared('matchCancellationPolicy')&&['EXCLUDE_FROM_COMPETITION','REQUIRES_REPLACEMENT'].includes(String(values.cancelledMatchPolicy));
 if(action==='RECOGNIZE')return declared('resultRecognitionPolicy')&&!rules.missing.FINALIZE.length;
 if(action==='FORFEIT'){
  const base=rules.base?.rules??{},policy=values.forfeitPolicy??base.forfeitPolicy,winner=values.forfeitWinnerScore??base.forfeitWinnerScore,loser=values.forfeitLoserScore??base.forfeitLoserScore;
  return ['ORGANIZER_DECISION','WALKOVER'].includes(String(policy))&&Number.isInteger(winner)&&Number.isInteger(loser)&&Number(winner)>Number(loser);
 }
 return action==='REQUEST_EVIDENCE'||action==='DISMISS';
}
function policyActions(actions:AdministrationAction[],rules:Awaited<ReturnType<typeof getEffectiveMatchRules>>){return actions.filter(action=>actionPolicyReady(action,rules));}
export function administrationActions(status:string,clockPhase:string|null,hasOfficialResult:boolean,operationStatus?:string|null):AdministrationAction[]{
 if(hasOfficialResult||['VERIFIED','LOCKED','CANCELLED'].includes(status))return ['REQUEST_EVIDENCE','DISMISS'];
 if(operationStatus==='REPLAY_REQUIRED')return ['REQUEST_EVIDENCE','DISMISS'];
 if(status==='POSTPONED')return ['CONTINUE','REPLAY','CANCEL','RECOGNIZE','FORFEIT','REQUEST_EVIDENCE','DISMISS'];
 if(status==='IN_PROGRESS')return ['SUSPEND','POSTPONE','CANCEL','RECOGNIZE','FORFEIT','REQUEST_EVIDENCE','DISMISS'];
 if(status==='FINISHED')return ['RECOGNIZE','REQUEST_EVIDENCE','DISMISS'];
 return ['SCHEDULED','LINEUP_CONFIRMED','UNSCHEDULED'].includes(status)?['POSTPONE','CANCEL','FORFEIT','REQUEST_EVIDENCE','DISMISS']:['REQUEST_EVIDENCE','DISMISS'];
}
async function lockedMatch(c:PoolClient,id:string){
 const m=(await c.query('SELECT * FROM matches WHERE id=$1 FOR UPDATE',[id])).rows[0];
 if(!m)throw new AppError(404,'Không tìm thấy trận.','MATCH_NOT_FOUND');return m;
}
export async function createAdministrativeCase(matchId:string,actorId:string,input:Row,scheduleContext?:OperationScheduleContext):Promise<Row>{
 if(!incidentKinds.includes(input.kind)||typeof input.description!=='string'||input.description.trim().length<5||input.description.length>4000||input.evidence!=null&&(typeof input.evidence!=='string'||input.evidence.length>4000))throw new AppError(400,'Cần loại sự cố, mô tả từ 5–4000 ký tự và chứng cứ hợp lệ.','INCIDENT_INVALID');
 if(input.kind==='LINEUP_NOT_SUBMITTED'&&input.note!=null&&(typeof input.note!=='string'||input.note.length>2000))throw new AppError(400,'Ghi chú trọng tài tối đa 2000 ký tự.','INCIDENT_INVALID');
 if(input.playerId!=null&&!uuid(input.playerId)||input.occurredAt!=null&&(typeof input.occurredAt!=='string'||!Number.isFinite(Date.parse(input.occurredAt)))||input.proposedAction!=null&&(typeof input.proposedAction!=='string'||input.proposedAction.length>2000))throw new AppError(400,'Đối tượng, thời điểm hoặc đề xuất xử lý không hợp lệ.','INCIDENT_CONTEXT_INVALID');
 if(input.kind==='LINEUP_NOT_SUBMITTED'&&!scheduleContext){
  return withOperationScheduleLock(matchId,context=>createAdministrativeCase(matchId,actorId,input,context));
 }
 const c=await getPool().connect();let item:Row,tournamentId='',teamIds:string[]=[];
 try{await c.query('BEGIN');const match=await lockedMatch(c,matchId);tournamentId=match.tournament_id;
  let evidence=input.evidence?.trim()||null,description=input.description.trim();
  if(input.teamId!=null){
   if(!uuid(input.teamId)||![match.home_team_id,match.away_team_id].includes(input.teamId))throw new AppError(400,'Đội liên quan phải thuộc trận đang xử lý.','INCIDENT_TEAM_MISMATCH');
   if(input.kind!=='LINEUP_NOT_SUBMITTED'){
    let details:Row={};
    if(evidence){try{const parsed=JSON.parse(evidence);if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed))details=parsed as Row;else details.note=evidence;}catch{details.note=evidence;}}
    evidence=JSON.stringify({...details,teamId:input.teamId});
   }
  }
  if(input.playerId!=null&&(!input.teamId||!(await c.query('SELECT 1 FROM lineups WHERE match_id=$1 AND team_id=$2 AND player_id=$3',[matchId,input.teamId,input.playerId])).rowCount))throw new AppError(400,'Cầu thủ liên quan phải thuộc đội hình trận của đúng đội.','INCIDENT_PLAYER_MISMATCH');
  if(input.kind!=='LINEUP_NOT_SUBMITTED'&&(input.playerId||input.occurredAt||input.proposedAction)){
   let details:Row={};if(evidence){try{const value=JSON.parse(evidence);details=value&&typeof value==='object'&&!Array.isArray(value)?value:{note:evidence};}catch{details={note:evidence};}}
   evidence=JSON.stringify({...details,...input.playerId?{playerId:input.playerId}:{},...input.occurredAt?{occurredAt:new Date(input.occurredAt).toISOString()}:{},...input.proposedAction?.trim()?{proposedAction:input.proposedAction.trim()}:{}});
  }
  if(input.kind==='LINEUP_NOT_SUBMITTED'){
   if(!scheduleContext||scheduleContext.schedule.status!=='PUBLISHED')throw new AppError(409,'Cần lịch thi đấu chính thức đã công bố để ghi nhận quá hạn nộp đội hình.','SQUAD_SCHEDULE_INVALID');
   if(!uuid(input.teamId)||![match.home_team_id,match.away_team_id].includes(input.teamId))throw new AppError(400,'Chọn đúng đội tham gia trận để lập hồ sơ quá hạn đội hình.','SQUAD_TEAM_MISMATCH');
   const kickoff=Date.parse(scheduleContext.schedule.scheduledDate),now=await matchOperationNow(matchId,c);
   if(!Number.isFinite(kickoff))throw new AppError(409,'Lịch thi đấu chưa có giờ hợp lệ.','SQUAD_SCHEDULE_INVALID');
   if(now.getTime()<kickoff)throw new AppError(409,'Chỉ ghi nhận vi phạm khi đã đến giờ thi đấu chính thức.','LINEUP_NO_SHOW_NOT_DUE');
   if(!['SCHEDULED','LINEUP_CONFIRMED'].includes(match.status))throw new AppError(409,'Trạng thái trận không cho phép lập hồ sơ chưa nộp đội hình.','LINEUP_NO_SHOW_MATCH_LOCKED');
   const clock=(await c.query("SELECT phase FROM match_clock_states WHERE match_id=$1 FOR UPDATE",[matchId])).rows[0];
   if(clock&&clock.phase!=='NOT_STARTED')throw new AppError(409,'Trận đã bắt đầu; không thể lập hồ sơ chưa nộp đội hình.','LINEUP_NO_SHOW_MATCH_LOCKED');
   const rules=await getEffectiveMatchRules(matchId,c),deadlineRules=[rules.rules.values.lineupSubmissionMinutes,rules.rules.values.lineupEditMinutes].filter((value):value is number=>typeof value==='number');
   if(!deadlineRules.length)throw new AppError(409,'Điều lệ chưa xác định hạn gửi đội hình lần đầu.','SQUAD_SUBMISSION_RULE_MISSING');
   const firstDeadlineMinutes=Math.max(...deadlineRules);
   teamIds=[match.home_team_id,match.away_team_id].filter((id:string|null)=>Boolean(id)) as string[];
   const squads=(await c.query('SELECT team_id,submitted_at,revision FROM match_squads WHERE match_id=$1 AND team_id=ANY($2::uuid[])',[matchId,teamIds])).rows;
   const target=squads.find(row=>row.team_id===input.teamId);
   if(target?.submitted_at)throw new AppError(409,'Đội đã gửi đội hình hợp lệ; không thuộc trường hợp chưa nộp danh sách.','LINEUP_NO_SHOW_NOT_APPLICABLE');
   const bothTeamsUnsubmitted=teamIds.every(id=>!squads.find(row=>row.team_id===id)?.submitted_at);
   const pending=(await c.query("SELECT id,status,requested_at,deadline_at,reason FROM match_squad_late_submission_requests WHERE match_id=$1 AND team_id=$2 FOR UPDATE",[matchId,input.teamId])).rows[0]??null;
   if(pending?.status==='OPEN'&&now.getTime()>=Date.parse(pending.deadline_at.toISOString())){
    await c.query("UPDATE match_squad_late_submission_requests SET status='EXPIRED',completed_at=NOW() WHERE id=$1 AND status='OPEN'",[pending.id]);
    await c.query("INSERT INTO match_squad_history(match_id,team_id,revision,action,actor_id,reason,snapshot) VALUES($1,$2,$3,'LATE_SUBMISSION_EXPIRED',$4,'Đã đến giờ thi đấu mà chưa nộp bổ sung',jsonb_build_object('requestId',$5::uuid,'deadlineAt',$6::timestamptz))",[matchId,input.teamId,target?.revision??0,actorId,pending.id,pending.deadline_at]);
    pending.status='EXPIRED';
   }
   const snapshot={rule:'LINEUP_NOT_SUBMITTED',teamId:input.teamId,kickoff:new Date(kickoff).toISOString(),firstSubmissionDeadline:new Date(kickoff-firstDeadlineMinutes*60000).toISOString(),reportedAt:now.toISOString(),request:pending?{id:pending.id,status:pending.status,requestedAt:pending.requested_at.toISOString(),deadlineAt:pending.deadline_at.toISOString(),reason:pending.reason}:null,squadRevision:target?.revision??0,bothTeamsUnsubmitted};
   evidence=JSON.stringify(snapshot);
   description=`Đội chưa nộp danh sách thi đấu hợp lệ khi đến giờ chính thức ${matchTimeLabel(kickoff)}.${bothTeamsUnsubmitted?' Cả hai đội đều chưa nộp; cần BTC xử lý theo điều lệ, không suy diễn đội thua.':''}${typeof input.note==='string'&&input.note.trim()?` Ghi chú trọng tài: ${input.note.trim().slice(0,2000)}`:''}`;
   const prior=(await c.query("SELECT * FROM match_administrative_cases WHERE match_id=$1 AND kind='LINEUP_NOT_SUBMITTED' LIMIT 1",[matchId])).rows[0];
   if(prior){await c.query('COMMIT');return prior;}
  }
  const duplicate=(await c.query('SELECT * FROM match_administrative_cases WHERE match_id=$1 AND kind=$2 AND description=$3 AND evidence IS NOT DISTINCT FROM $4::text AND reported_by=$5 AND resolved_at IS NULL LIMIT 1',[matchId,input.kind,description,evidence,actorId])).rows[0];
  if(duplicate){await c.query('COMMIT');return duplicate;}
  item=(await c.query(`INSERT INTO match_administrative_cases(match_id,kind,description,evidence,reported_by) VALUES($1,$2,$3,$4,$5) RETURNING *`,[matchId,input.kind,description,evidence,actorId])).rows[0];
  await enqueueCaseWorkflow(c,`incident-reported:${item.id}`,{caseId:item.id,matchId,tournamentId,reporterId:actorId,teamIds:[match.home_team_id,match.away_team_id].filter(Boolean),title:'Có báo cáo sự cố / vi phạm cần xem xét'});
  await publishMatchUpdate(c,matchId,'match.incident.reported');await c.query('COMMIT');
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 return {...item,notificationFailures:[],notificationDelivery:'QUEUED'};
}
export async function administrativeContext(matchId:string){
 const q=getPool();const [cases,decisions,clock,result,pending,scheduleRows,supplements,caseDelivery]=await Promise.all([
  q.query('SELECT * FROM match_administrative_cases WHERE match_id=$1 ORDER BY created_at DESC,id',[matchId]),
  q.query('SELECT * FROM match_administrative_decisions WHERE match_id=$1 ORDER BY revision DESC',[matchId]),
  q.query('SELECT * FROM match_clock_states WHERE match_id=$1',[matchId]),
  q.query("SELECT status FROM match_results WHERE match_id=$1 AND status='APPROVED'",[matchId]),
  q.query('SELECT target,attempts,error_code FROM match_administrative_outbox WHERE completed_at IS NULL AND decision_id IN(SELECT id FROM match_administrative_decisions WHERE match_id=$1)',[matchId]),
  (async()=>{const p=(await import('../scheduling/lib/db')).getPool();return p.query("SELECT operation_status FROM schedules WHERE match_id=$1 AND status<>'CANCELLED' ORDER BY updated_at DESC LIMIT 1",[matchId]);})(),
  q.query('SELECT s.* FROM match_case_supplements s JOIN match_administrative_cases c ON c.id=s.case_id WHERE c.match_id=$1 ORDER BY s.created_at',[matchId]),
  q.query("SELECT 'CASE_NOTIFICATION' AS target,attempts,error_code FROM match_case_workflow_outbox WHERE payload->>'matchId'=$1 AND completed_at IS NULL UNION ALL SELECT 'CORRECTION_NOTIFICATION' AS target,attempts,error_code FROM match_correction_workflow_outbox WHERE payload->>'matchId'=$1 AND completed_at IS NULL",[matchId])]);
 const m=(await q.query('SELECT status,administration_revision FROM matches WHERE id=$1',[matchId])).rows[0];
 if(!m)throw new AppError(404,'Không tìm thấy trận.','MATCH_NOT_FOUND');
 const rules=await getEffectiveMatchRules(matchId);
 return {cases:cases.rows,decisions:decisions.rows,supplements:supplements.rows,revision:m.administration_revision,clockVersion:clock.rows[0]?.version??0,actions:policyActions(administrationActions(m.status,clock.rows[0]?.phase??null,Boolean(result.rowCount),scheduleRows.rows[0]?.operation_status??null),rules),policyMissing:{interruption:!actionPolicyReady('POSTPONE',rules),cancellation:!actionPolicyReady('CANCEL',rules),recognition:!actionPolicyReady('RECOGNIZE',rules),forfeit:!actionPolicyReady('FORFEIT',rules),lineupNoShowForfeit:!lineupNoShowForfeitPolicyReady(rules)},synchronization:{complete:!pending.rowCount&&!caseDelivery.rowCount,pending:[...pending.rows,...caseDelivery.rows]}};
}
export async function decideAdministrativeCase(matchId:string,caseId:string,actorId:string,input:Row,providedClient?:PoolClient,scheduleContext?:OperationScheduleContext):Promise<{decision:Row;alreadyApplied:boolean}>{
 if(!uuid(input.requestId)||!Number.isInteger(input.expectedVersion)||!Number.isInteger(input.expectedMatchRevision)||!Number.isInteger(input.expectedClockVersion)||typeof input.basis!=='string'||input.basis.trim().length<5||input.basis.length>4000||typeof input.reason!=='string'||input.reason.trim().length<10||input.reason.length>4000)throw new AppError(400,'Cần căn cứ điều lệ, lý do và phiên bản hồ sơ/trận/đồng hồ hiện tại.','ADMINISTRATIVE_DECISION_INVALID');
 const signature=createHash('sha256').update(JSON.stringify({matchId,caseId,actorId,action:input.action,basis:input.basis.trim(),reason:input.reason.trim(),forfeitingTeamId:input.forfeitingTeamId??null})).digest('hex');
  if(!providedClient&&!scheduleContext&&input.action!=='DISMISS'){
  const current=await readOperationSchedule(matchId);
  if(current?.schedule.status==='PUBLISHED')return withOperationScheduleLock(matchId,context=>decideAdministrativeCase(matchId,caseId,actorId,input,undefined,context),input.action==='CONTINUE');
 }
 const c=providedClient??await getPool().connect();try{if(!providedClient)await c.query('BEGIN');const m=await lockedMatch(c,matchId);
  const prior=(await c.query('SELECT * FROM match_administrative_decisions WHERE request_id=$1',[input.requestId])).rows[0];
  if(prior){if(prior.after_snapshot.requestSignature!==signature)throw new AppError(409,'Mã thao tác đã được dùng cho quyết định khác.','ADMINISTRATIVE_REQUEST_REUSED');if(!providedClient)await c.query('COMMIT');return {decision:prior,alreadyApplied:true};}
  const item=(await c.query('SELECT * FROM match_administrative_cases WHERE id=$1 AND match_id=$2 FOR UPDATE',[caseId,matchId])).rows[0];
  if(!item)throw new AppError(404,'Không tìm thấy hồ sơ sự cố của trận.','INCIDENT_NOT_FOUND');
  const discipline=(await (await import('../discipline/lib/db')).getPool().query('SELECT id FROM disciplinary_decisions WHERE administrative_case_id=$1 LIMIT 1',[caseId])).rows[0];
  if(discipline)throw new AppError(409,'Hồ sơ đã có quyết định kỷ luật. Xem lịch sử quyết định và trạng thái đồng bộ.','INCIDENT_DISCIPLINE_DECISION_EXISTS');
  const qd11=qd11Evidence(item.evidence);
  const noShow=item.kind==='LINEUP_NOT_SUBMITTED'?noShowEvidence(item.evidence):null;
  if(input.action==='FORFEIT'&&!forfeitIncidentEligible(item.kind))throw new AppError(409,'Chỉ xử lý xử thua từ hồ sơ vắng mặt, bỏ cuộc, không nộp đội hình hoặc thiếu cầu thủ đủ điều kiện.','FORFEIT_CASE_KIND_NOT_ALLOWED');
  if(item.kind==='LINEUP_NOT_SUBMITTED'&&!noShow)throw new AppError(409,'Hồ sơ chưa nộp đội hình thiếu snapshot hợp lệ; không thể quyết định xử thua.','LINEUP_NO_SHOW_EVIDENCE_INVALID');
  if(qd11&&item.kind!=='INSUFFICIENT_PLAYERS')throw new AppError(409,'Hồ sơ QĐ11 không đúng loại vi phạm; cần ghi nhận lại theo đúng nghiệp vụ.','QD11_EVIDENCE_INVALID');
  if(input.action==='FORFEIT'&&item.kind==='INSUFFICIENT_PLAYERS'&&!qd11)throw new AppError(409,'Thiếu cầu thủ chỉ được xử lý theo QĐ11 sau thời gian chờ và snapshot kiểm tra hợp lệ.','QD11_EVIDENCE_REQUIRED');
  if(qd11&&![m.home_team_id,m.away_team_id].includes(qd11.teamId))throw new AppError(409,'Hồ sơ QĐ11 không khớp đội của trận.','QD11_TEAM_MISMATCH');
  const recordedTeamId=incidentTeamId(item.evidence);
  if(input.action==='FORFEIT'&&recordedTeamId&&input.forfeitingTeamId!==recordedTeamId)throw new AppError(409,'Đội bị xử lý phải khớp đội đã được ghi nhận trong hồ sơ.','INCIDENT_TEAM_MISMATCH');
  if(input.action==='FORFEIT'&&qd11&&input.forfeitingTeamId!==qd11.teamId)throw new AppError(409,'Đội bị xử lý phải là đội được ghi nhận trong bằng chứng QĐ11.','QD11_TEAM_MISMATCH');
  if(input.action==='FORFEIT'&&noShow&&input.forfeitingTeamId!==noShow.teamId)throw new AppError(409,'Đội bị xử lý phải khớp hồ sơ chưa nộp đội hình.','LINEUP_NO_SHOW_TEAM_MISMATCH');
  const clock=(await c.query('SELECT * FROM match_clock_states WHERE match_id=$1 FOR UPDATE',[matchId])).rows[0];
  if(item.resolved_at||item.version!==input.expectedVersion||m.administration_revision!==input.expectedMatchRevision||(clock?.version??0)!==input.expectedClockVersion)throw new AppError(409,'Hồ sơ, trận hoặc đồng hồ vừa thay đổi. Tải lại trước khi quyết định.','ADMINISTRATIVE_VERSION_CONFLICT');
  const official=Boolean((await c.query("SELECT 1 FROM match_results WHERE match_id=$1 AND status='APPROVED'",[matchId])).rowCount);
  const rules=await getEffectiveMatchRules(matchId,c);
  if(!administrationActions(m.status,clock?.phase??null,official,scheduleContext?.schedule.operationStatus).includes(input.action))throw new AppError(409,'Quyết định không hợp lệ với trạng thái trận hoặc trạng thái lịch. Kết quả chính thức phải qua đính chính.','ADMINISTRATIVE_ACTION_NOT_ALLOWED');
  if(!actionPolicyReady(input.action,rules))throw new AppError(409,'Điều lệ đã công bố chưa xác định căn cứ và thẩm quyền cho quyết định này. Giữ hồ sơ sự cố ở trạng thái cần BTC xử lý, không tự áp dụng.','ADMINISTRATIVE_RULE_UNDEFINED',{action:input.action,missing:input.action==='POSTPONE'||input.action==='SUSPEND'||input.action==='CONTINUE'||input.action==='REPLAY'?['matchInterruptionPolicy']:input.action==='CANCEL'?['matchCancellationPolicy','cancelledMatchPolicy']:input.action==='RECOGNIZE'?['resultRecognitionPolicy','FINALIZE']:['forfeitPolicy','forfeitWinnerScore','forfeitLoserScore']});
  const now=await matchOperationNow(matchId,c),before:Row={match:m,clock:clock??null,case:{id:item.id,version:item.version,resolvedAt:item.resolved_at}},id=randomUUID();
  let status=m.status,operationStatus:string|null=null;
  if(input.action==='POSTPONE'||input.action==='SUSPEND'){status='POSTPONED';operationStatus=input.action==='SUSPEND'?'SUSPENDED':'POSTPONED';await freezeMatchClock(c,matchId,input.action==='SUSPEND'?'PLAY_SUSPENDED':'POSTPONED',actorId,input.reason);}
  else if(input.action==='CANCEL'){status='CANCELLED';operationStatus='CANCELLED';await freezeMatchClock(c,matchId,'CANCELLED',actorId,input.reason);}
  else if(input.action==='CONTINUE'){
   const context=scheduleContext;
   if(!context||context.schedule.status!=='PUBLISHED'||!['POSTPONED','SUSPENDED'].includes(context.schedule.operationStatus??'')||!crewReadiness({...context,schedule:{...context.schedule,operationStatus:null}}).valid)throw new AppError(409,'Cần lịch và tổ trọng tài công bố còn khớp, đồng bộ trạng thái hoãn và xác nhận tiếp tục.','CONTINUATION_SCHEDULE_CREW_REQUIRED');
   if(Date.parse(context.schedule.scheduledDate)>now.getTime())throw new AppError(409,'Chưa đến giờ tiếp tục theo lịch đã công bố.','MATCH_KICKOFF_NOT_REACHED');
   status=clock&&clock.phase!=='NOT_STARTED'?'IN_PROGRESS':'SCHEDULED';operationStatus='ACTIVE';
   if(clock)await c.query("UPDATE match_clock_states SET is_running=FALSE,started_at=NULL,interruption_kind=$2,interruption_reason=$3,version=version+1,updated_by=$4,updated_at=$5 WHERE match_id=$1",[matchId,status==='IN_PROGRESS'?'PLAY_SUSPENDED':null,input.reason,actorId,now]);
  }else if(input.action==='FORFEIT'){
   const scheduledAt=Date.parse(String(scheduleContext?.schedule.scheduledDate??m.match_date??''));
   if(!Number.isFinite(scheduledAt))throw new AppError(409,'Không thể xử thua khi trận chưa có giờ thi đấu hợp lệ','MATCH_SCHEDULE_REQUIRED');
   if(noShow){
    if(scheduleContext?.schedule.status!=='PUBLISHED')throw new AppError(409,'Cần lịch chính thức đã công bố để quyết định hồ sơ không nộp đội hình.','SQUAD_SCHEDULE_INVALID');
    if(now.getTime()<scheduledAt)throw new AppError(409,'Chỉ BTC mới quyết định sau giờ thi đấu chính thức.','LINEUP_NO_SHOW_NOT_DUE');
    if(noShow.bothTeamsUnsubmitted)throw new AppError(409,'Cả hai đội đều chưa nộp danh sách; không được tự suy diễn một đội bị xử thua.','LINEUP_BOTH_TEAMS_NO_SHOW');
    const currentSquad=(await c.query('SELECT submitted_at FROM match_squads WHERE match_id=$1 AND team_id=$2 FOR UPDATE',[matchId,noShow.teamId])).rows[0];
    if(currentSquad?.submitted_at)throw new AppError(409,'Đội đã có đội hình hợp lệ; hồ sơ không nộp không còn áp dụng.','LINEUP_NO_SHOW_NOT_APPLICABLE');
    if(!lineupNoShowForfeitPolicyReady(rules))throw new AppError(409,'Điều lệ riêng về xử thua khi không nộp đội hình chưa được phê duyệt và công bố. QĐ11 không áp dụng cho trường hợp này.','LINEUP_NO_SHOW_POLICY_UNDEFINED');
   }else if(item.kind==='INSUFFICIENT_PLAYERS'&&now.getTime()<scheduledAt+15*60*1000)throw new AppError(409,'Chỉ được xử thua do không đủ cầu thủ sau 15 phút kể từ giờ thi đấu','FORFEIT_WAITING_PERIOD');
   const b=rules.base.rules;
   if(!b||!['ORGANIZER_DECISION','WALKOVER'].includes(String(b.forfeitPolicy))||!Number.isInteger(b.forfeitWinnerScore)||!Number.isInteger(b.forfeitLoserScore)||Number(b.forfeitWinnerScore)<=Number(b.forfeitLoserScore)||noShow&&(Number(b.forfeitWinnerScore)!==3||Number(b.forfeitLoserScore)!==0))throw new AppError(409,'Điều lệ chưa có chính sách và tỷ số xử thua hợp lệ. Không tự đặt tỷ số.','FORFEIT_POLICY_UNDEFINED');
   await recordForfeitResult({matchId,forfeitingTeamId:input.forfeitingTeamId,reason:input.reason,winnerScore:Number(b.forfeitWinnerScore),loserScore:Number(b.forfeitLoserScore),policy:String(b.forfeitPolicy)},actorId,c);
   status='VERIFIED';operationStatus='RESOLVED';
  }else if(input.action==='RECOGNIZE'){
   if(!clock?.actual_started_at)throw new AppError(409,'Trận chưa thi đấu không có tỷ số trên sân để công nhận. Dùng quyết định hành chính phù hợp.','RECOGNITION_FIELD_DATA_REQUIRED');
   const outcome=await stageOutcome(matchId,c);if(outcome.unknownPhase)throw new AppError(409,'Diễn biến chưa đủ pha thi đấu để xác định tỷ số.','RESULT_EVENT_PHASE_UNKNOWN');
   assertResultRulePolicy(rules,outcome.input,true);
   await freezeMatchClock(c,matchId,'POSTPONED',actorId,input.reason);
   await c.query('UPDATE match_clock_states SET actual_ended_at=COALESCE(actual_ended_at,$2) WHERE match_id=$1',[matchId,now]);
   const s=outcome.input,args=[matchId,s.homeScore,s.awayScore,s.homeExtraTimeScore,s.awayExtraTimeScore,s.homePenaltyScore,s.awayPenaltyScore,actorId,outcome.winnerTeamId,now,input.reason];
   const result=(await c.query('SELECT id FROM match_results WHERE match_id=$1 FOR UPDATE',[matchId])).rows[0];
   if(result)await c.query(`UPDATE match_results SET home_score=$2,away_score=$3,home_extra_time_score=$4,away_extra_time_score=$5,home_penalty_score=$6,away_penalty_score=$7,recorded_by=$8,winner_team_id=$9,finished_at=$10,notes=$11,status='APPROVED',result_origin='ADMINISTRATIVE',recorded_at=NOW() WHERE match_id=$1`,args);
   else await c.query(`INSERT INTO match_results(match_id,home_score,away_score,home_extra_time_score,away_extra_time_score,home_penalty_score,away_penalty_score,recorded_by,winner_team_id,finished_at,notes,status,result_origin) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'APPROVED','ADMINISTRATIVE')`,args);
   status='VERIFIED';operationStatus='RESOLVED';await c.query("UPDATE matches SET status='VERIFIED' WHERE id=$1",[matchId]);
   if(outcome.winnerTeamId)await advanceApprovedKnockoutWinner(c,matchId,outcome.winnerTeamId);
   await recalculateStandings(c,m.tournament_id);
  }else if(input.action==='REPLAY'){
   // A replay decision is not permission to overwrite this fixture or reset its clock.
   // The replacement fixture/schedule must be prepared through the official fixture and scheduling workflow.
   before.replayRequiresFixture=true;
   before.officialResultExists=official;
   await freezeMatchClock(c,matchId,'POSTPONED',actorId,input.reason);
   status='POSTPONED';operationStatus='REPLAY_REQUIRED';
  }
  const revision=m.administration_revision+1;
  await c.query('UPDATE matches SET status=$2,administration_revision=$3,updated_at=NOW() WHERE id=$1',[matchId,status,revision]);
  const after={match:(await c.query('SELECT * FROM matches WHERE id=$1',[matchId])).rows[0],clock:(await c.query('SELECT * FROM match_clock_states WHERE match_id=$1',[matchId])).rows[0]??null,case:{id:item.id,version:item.version+1,resolvedAt:input.action==='REQUEST_EVIDENCE'?null:now.toISOString()},operationStatus,requestSignature:signature};
  const decision=(await c.query(`INSERT INTO match_administrative_decisions(id,request_id,case_id,match_id,revision,action,basis,reason,actor_id,before_snapshot,after_snapshot,rule_snapshot) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,$12::jsonb) RETURNING *`,[id,input.requestId,caseId,matchId,revision,input.action,input.basis.trim(),input.reason.trim(),actorId,JSON.stringify(before),JSON.stringify(after),JSON.stringify(rules)])).rows[0];
  if(input.action==='REPLAY')await c.query('INSERT INTO match_replay_attempts(match_id,decision_id,snapshot) VALUES($1,$2,$3::jsonb)',[matchId,id,JSON.stringify(before)]);
  if(input.action==='REQUEST_EVIDENCE')await c.query('UPDATE match_administrative_cases SET version=version+1 WHERE id=$1',[caseId]);
  else await c.query('UPDATE match_administrative_cases SET resolved_at=NOW(),version=version+1 WHERE id=$1',[caseId]);
  if(qd11&&input.action!=='REQUEST_EVIDENCE')await c.query('UPDATE match_preparation_issues SET resolved_by=$3,resolved_at=NOW(),resolution=$4 WHERE id=$1 AND match_id=$2 AND resolved_at IS NULL',[qd11.preparationIssueId,matchId,actorId,input.reason.trim()]);
  const payload={matchId,tournamentId:m.tournament_id,revision,operationStatus,actorId,reason:input.reason,action:input.action,homeTeamId:m.home_team_id,awayTeamId:m.away_team_id};
  if(input.action==='REQUEST_EVIDENCE')await enqueueCaseWorkflow(c,`incident-request:${id}`,{caseId:item.id,matchId,tournamentId:m.tournament_id,reporterId:item.reported_by,teamIds:[m.home_team_id,m.away_team_id].filter(Boolean),title:'BTC yêu cầu bổ sung hồ sơ sự cố'});
  else for(const target of operationStatus?['SCHEDULING','NOTIFICATION']:['NOTIFICATION'])await c.query('INSERT INTO match_administrative_outbox(decision_id,target,payload) VALUES($1,$2,$3::jsonb)',[id,target,JSON.stringify(payload)]);
  await publishMatchUpdate(c,matchId,'match.administrative-decision');if(!providedClient)await c.query('COMMIT');return {decision,alreadyApplied:false};
 }catch(e){if(!providedClient)await c.query('ROLLBACK');throw e;}finally{if(!providedClient)c.release();}
}
