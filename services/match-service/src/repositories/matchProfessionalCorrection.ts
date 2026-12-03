import type { PoolClient } from 'pg';
import { isDeepStrictEqual } from 'node:util';
import { AppError } from '../lib/errors';
import type { MatchCorrectionProposal } from '../models/match';
import { writeMatchEvent, mapEvent,validateMatchEventInput } from './matchEventMutationRepository';
import { matchStageScores } from '@sfl/shared';
import { getEffectiveMatchRules } from '../services/matchOperationRulesService';
import {validateReportInput} from './matchReportRepository';

const uuid=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(v);
export async function snapshotProfessionalCorrection(c:PoolClient,matchId:string,proposal:MatchCorrectionProposal){
 const changes=proposal.eventChanges??[],lineups=proposal.lineupChanges??[];
 if(!Array.isArray(changes)||!Array.isArray(lineups)||changes.length>100||lineups.length>100)throw new AppError(400,'Danh sách đính chính không hợp lệ.','CORRECTION_PROPOSAL_INVALID');
 if(new Set(changes.map(i=>i?.eventId)).size!==changes.length||new Set(lineups.map(i=>i?.lineupId)).size!==lineups.length)throw new AppError(400,'Mỗi sự kiện hoặc cầu thủ chỉ có một đề xuất đính chính.','CORRECTION_DUPLICATE_SOURCE');
 const events:Record<string,any>[]=[],players:Record<string,any>[]=[];
 const rules=lineups.length?await getEffectiveMatchRules(matchId,c):null;
 let report:Record<string,any>|undefined;
 if(proposal.reportChanges!==undefined){if(!proposal.reportChanges||typeof proposal.reportChanges!=='object'||Array.isArray(proposal.reportChanges)||Object.keys(proposal.reportChanges).some(k=>!['weather','attendance','notes'].includes(k)))throw new AppError(400,'Chỉ đính chính các trường biên bản được hỗ trợ.','REPORT_CORRECTION_INVALID');report=(await c.query("SELECT * FROM match_reports WHERE match_id=$1 AND status='APPROVED'",[matchId])).rows[0];if(!report)throw new AppError(409,'Chưa có biên bản chính thức để đối chiếu.','REPORT_NOT_APPROVED');validateReportInput({matchId,refereeId:report.referee_id,...proposal.reportChanges,attendance:proposal.reportChanges.attendance??undefined});}
 for(const change of changes){
  if(!change||!uuid(change.eventId)||!Number.isInteger(change.expectedRevision)||change.expectedRevision<1)throw new AppError(400,'Cần mã và phiên bản sự kiện hợp lệ.','CORRECTION_PROPOSAL_INVALID');
  const row=(await c.query('SELECT * FROM match_events WHERE id=$1 AND match_id=$2',[change.eventId,matchId])).rows[0];
  if(!row||row.voided_at||row.revision!==change.expectedRevision)throw new AppError(409,'Sự kiện nguồn đã thay đổi.','EVENT_VERSION_CONFLICT');
  if(row.event_type==='SUBSTITUTION_IN')throw new AppError(400,'Đính chính thay người từ sự kiện cầu thủ ra; cả cặp sẽ được cập nhật nguyên tử.','ATOMIC_SUBSTITUTION_REQUIRED');
  validateMatchEventInput({matchId,teamId:change.teamId,playerId:change.playerId,eventType:change.eventType,relatedPlayerId:change.relatedPlayerId,description:change.description,visibility:row.visibility});
  events.push(row);
 }
 for(const change of lineups){
  if(!change||!uuid(change.lineupId)||!Number.isInteger(change.jerseyNumber)||change.jerseyNumber<1||rules?.rules.values.shirtNumbers==='UNIQUE_1_99'&&change.jerseyNumber>99||!['GK','GOALKEEPER','DEF','DF','MID','MF','FWD','FW'].includes(change.position))throw new AppError(400,'Số áo hoặc vị trí đính chính không hợp lệ.','LINEUP_CORRECTION_INVALID');
  const row=(await c.query('SELECT * FROM lineups WHERE id=$1 AND match_id=$2',[change.lineupId,matchId])).rows[0];
  if(!row)throw new AppError(409,'Cầu thủ không thuộc đội hình trận.','LINEUP_CORRECTION_SCOPE_MISMATCH');players.push(row);
 }
 return {events,lineups:players,...report?{report}:{}};
}

/** Called only while approving the frozen request under the Match row lock. */
export async function applyProfessionalCorrection(c:PoolClient,request:Record<string,any>,actor:string,reason:string){
 const proposal=request.proposed_result as MatchCorrectionProposal,changes=proposal.eventChanges??[],lineups=proposal.lineupChanges??[];
 if(!changes.length&&!lineups.length&&!proposal.reportChanges)return;
 if(reason.trim().length<5)throw new AppError(400,'BTC cần ghi căn cứ xét duyệt đính chính.','CORRECTION_REVIEW_REASON_REQUIRED');
 const current=await snapshotProfessionalCorrection(c,request.match_id,proposal);
 if(proposal.reportChanges&&!isDeepStrictEqual(request.original_result.report,JSON.parse(JSON.stringify(current.report))))throw new AppError(409,'Biên bản đã thay đổi sau khi gửi yêu cầu.','REPORT_VERSION_CONFLICT');
 for(const key of ['events','lineups'] as const){const expected=request.original_result[key]??[];
  for(const row of current[key]){const old=expected.find((e:Record<string,any>)=>e.id===row.id);if(!old||!isDeepStrictEqual(old,JSON.parse(JSON.stringify(row))))throw new AppError(409,'Nguồn dữ liệu đã đổi sau khi gửi yêu cầu.','CORRECTION_SOURCE_CONFLICT');}
 }
 const match=(await c.query('SELECT home_team_id,away_team_id FROM matches WHERE id=$1',[request.match_id])).rows[0];
 const beforeRows=(await c.query('SELECT * FROM match_events WHERE match_id=$1 AND voided_at IS NULL',[request.match_id])).rows;
 const before=matchStageScores(beforeRows.map(mapEvent),match.home_team_id,match.away_team_id);
 // Jerseys are a match-only correction; the tournament roster and submitted squad version remain untouched.
 for(const change of lineups)await c.query('UPDATE lineups SET jersey_number=$2,position=$3 WHERE id=$1',[change.lineupId,change.jerseyNumber,change.position]);
 if(lineups.length&&(await c.query('SELECT team_id,jersey_number FROM lineups WHERE match_id=$1 GROUP BY team_id,jersey_number HAVING jersey_number IS NULL OR COUNT(*)>1',[request.match_id])).rowCount)throw new AppError(409,'Số áo đính chính bị trùng hoặc thiếu trong đội.','LINEUP_JERSEY_CONFLICT');
 if(lineups.length){const rules=await getEffectiveMatchRules(request.match_id,c);if(typeof rules.rules.values.goalkeepers==='number'&&(await c.query("SELECT team_id FROM lineups WHERE match_id=$1 GROUP BY team_id HAVING COUNT(*) FILTER(WHERE is_starting AND position IN ('GK','GOALKEEPER'))<>$2",[request.match_id,rules.rules.values.goalkeepers])).rowCount)throw new AppError(409,'Vị trí đính chính làm đội hình thiếu hoặc thừa thủ môn so với điều lệ.','LINEUP_GOALKEEPER_CONFLICT');}
 for(const change of changes){const source=current.events.find(e=>e.id===change.eventId)!;
  await writeMatchEvent({matchId:request.match_id,teamId:change.teamId,playerId:change.playerId,eventType:change.eventType,relatedPlayerId:change.relatedPlayerId,description:change.description,
   phase:source.phase,periodElapsedSeconds:source.period_elapsed_seconds,minute:source.minute,visibility:source.visibility,
   supersedesId:source.id,expectedRevision:change.expectedRevision,correctionReason:reason},actor,{client:c,requestId:request.id});
 }
 if(changes.some(change=>['GOAL','PENALTY_GOAL','OWN_GOAL'].includes(change.eventType)||['GOAL','PENALTY_GOAL','OWN_GOAL'].includes(current.events.find(e=>e.id===change.eventId)?.event_type))){
  const afterRows=(await c.query('SELECT * FROM match_events WHERE match_id=$1 AND voided_at IS NULL',[request.match_id])).rows;
  const after=matchStageScores(afterRows.map(mapEvent),match.home_team_id,match.away_team_id),original=request.original_result;
  if(before.unknownPhase||after.unknownPhase)throw new AppError(409,'Sự kiện ghi bàn cũ chưa có hiệp chính thức để đối chiếu.','RESULT_EVENT_PHASE_UNKNOWN');
  for(const [key,part,side] of [['homeScore','regulation','home'],['awayScore','regulation','away'],['homeExtraTimeScore','extraTime','home'],['awayExtraTimeScore','extraTime','away']] as const){
   const expected=Number(original[key]??0)+after[part][side]-before[part][side];
   if(Number(proposal[key]??0)!==expected)throw new AppError(409,'Tỷ số đề xuất chưa khớp các bàn thắng được đính chính.','CORRECTION_SCORE_EVENT_MISMATCH',{field:key,expected});
  }
 }
}
