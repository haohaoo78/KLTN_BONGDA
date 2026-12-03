import type { PoolClient } from "pg";
import { getPool } from "../../lib/db";
import { AppError } from "../../lib/errors";
import { getEffectiveMatchRules } from "../../services/matchOperationRulesService";
import { matchOperationNow } from '../../services/matchOperationTime';
import {manualDisciplineScope} from './manualDisciplineScope';
import { createDisciplinaryDecision } from "../repositories/disciplineRepository";
import type { DisciplinaryDecisionCreateInput, SuspensionCreateInput } from "../models/discipline";

export async function administrativeDisciplineSource(id:string,q:Pick<PoolClient,'query'>=getPool()){
 if(!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(id))throw new AppError(400,'Mã hồ sơ không hợp lệ.','INCIDENT_INVALID');
 const source=(await q.query(`SELECT c.*,m.tournament_id,m.home_team_id,m.away_team_id,m.stage
  FROM match_administrative_cases c JOIN matches m ON m.id=c.match_id WHERE c.id=$1`,[id])).rows[0];
 if(!source)throw new AppError(404,'Không tìm thấy hồ sơ sự cố.','INCIDENT_NOT_FOUND');
 return source;
}

/** Lock the Match source while Discipline commits its frozen basis and durable delivery. */
export async function issueAdministrativeDisciplinaryDecision(input:DisciplinaryDecisionCreateInput,actorId:string){
 const client=await getPool().connect();
 try{
  await client.query('BEGIN');
  const reference=await administrativeDisciplineSource(input.administrativeCaseId!,client);
  await client.query('SELECT id FROM matches WHERE id=$1 FOR UPDATE',[reference.match_id]);
  await client.query('SELECT id FROM match_administrative_cases WHERE id=$1 FOR UPDATE',[reference.id]);
  const source=await administrativeDisciplineSource(reference.id,client);
  if(!Number.isInteger(input.expectedCaseVersion)||Number(input.expectedCaseVersion)<1)throw new AppError(400,'Cần phiên bản hồ sơ hiện tại.','INCIDENT_VERSION_REQUIRED');
  if(!source.resolved_at&&source.version!==input.expectedCaseVersion)throw new AppError(409,'Hồ sơ sự cố vừa thay đổi. Tải lại trước khi quyết định.','ADMINISTRATIVE_VERSION_CONFLICT');
  let targetTeamId=input.teamId;
  if(input.playerId){
   const member=(await client.query('SELECT team_id FROM lineups WHERE match_id=$1 AND player_id=$2',[source.match_id,input.playerId])).rows[0];
   if(!member)throw new AppError(409,'Cầu thủ không thuộc đội hình trận làm căn cứ.','DISCIPLINE_PLAYER_NOT_IN_MATCH');
   if(targetTeamId&&targetTeamId!==member.team_id)throw new AppError(409,'Đội và cầu thủ bị xử lý không khớp.','DISCIPLINE_TARGET_MISMATCH');
   targetTeamId=member.team_id;
  }
  if(!targetTeamId||![source.home_team_id,source.away_team_id].includes(targetTeamId))throw new AppError(400,'Chọn đúng đội liên quan của trận.','DISCIPLINE_TEAM_REQUIRED');
  const rules=await getEffectiveMatchRules(source.match_id,client);
  if(!rules.base.regulationVersion)throw new AppError(409,'Hồ sơ chưa có căn cứ điều lệ chính thức.','MATCH_RULES_SOURCE_MISSING');
  const hasCount=input.additionalMatchesSuspended!==undefined,hasDates=input.startDate!==undefined;
  const suspension:SuspensionCreateInput|undefined=hasCount||hasDates?{playerId:input.playerId!,tournamentId:source.tournament_id,teamId:targetTeamId,type:'DISCIPLINARY',startDate:hasCount?(await matchOperationNow(source.match_id,client)).toISOString():input.startDate!,endDate:hasCount?undefined:input.endDate,reason:input.action.trim(),matchId:source.match_id,matchesSuspended:input.additionalMatchesSuspended??null,...manualDisciplineScope(rules,source.stage)}:undefined;
  const requests=await client.query('SELECT * FROM match_administrative_decisions WHERE case_id=$1 ORDER BY revision',[source.id]);
  const supplements=await client.query('SELECT * FROM match_case_supplements WHERE case_id=$1 ORDER BY created_at,id',[source.id]);
  const decision=await createDisciplinaryDecision(input,actorId,suspension,{caseId:source.id,version:source.version,resolvedAt:source.resolved_at,tournamentId:source.tournament_id,matchId:source.match_id,teamId:targetTeamId,submittedBy:source.reported_by,snapshot:{...source,requests:requests.rows,supplements:supplements.rows},rules});
  await client.query('COMMIT');return decision;
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}
