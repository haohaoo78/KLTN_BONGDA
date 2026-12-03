import { getPool } from "../../lib/db";
import { AppError } from "../../lib/errors";
import { matchOperationNow } from "../../services/matchOperationTime";
import { publishMatchUpdate } from "../../realtime/matchRealtime";

export type IncidentDecisionSource={id:string;version:number;actorId:string;basis:string;reason:string;rules:unknown};
/** Discipline has committed. Apply its incident resolution once, without changing sporting events/results. */
export async function applyIncidentDisciplineDecision(matchId:string,decisionId:string,source:IncidentDecisionSource){
 const client=await getPool().connect();
 try{
  await client.query('BEGIN');
  const match=(await client.query('SELECT * FROM matches WHERE id=$1 FOR UPDATE',[matchId])).rows[0];
  if(!match)throw new AppError(404,'Không tìm thấy trận nguồn.','MATCH_NOT_FOUND');
  const prior=(await client.query('SELECT * FROM match_administrative_decisions WHERE request_id=$1',[decisionId])).rows[0];
  if(prior){if(prior.case_id!==source.id||prior.action!=='DISCIPLINE')throw new Error('INCIDENT_DECISION_RECEIPT_MISMATCH');await client.query('COMMIT');return;}
  const incident=(await client.query('SELECT * FROM match_administrative_cases WHERE id=$1 AND match_id=$2 FOR UPDATE',[source.id,matchId])).rows[0];
  if(!incident||incident.resolved_at||incident.version!==source.version)throw new AppError(409,'Hồ sơ nguồn thay đổi; cần BTC đối chiếu quyết định đã ban hành.','INCIDENT_DISCIPLINE_APPLICATION_CONFLICT');
  const now=await matchOperationNow(matchId,client),revision=match.administration_revision+1;
  await client.query('UPDATE match_administrative_cases SET resolved_at=$2,version=version+1 WHERE id=$1',[incident.id,now]);
  await client.query('UPDATE matches SET administration_revision=$2,updated_at=NOW() WHERE id=$1',[matchId,revision]);
  const after=(await client.query('SELECT * FROM match_administrative_cases WHERE id=$1',[incident.id])).rows[0];
  await client.query(`INSERT INTO match_administrative_decisions(request_id,case_id,match_id,revision,action,basis,reason,actor_id,before_snapshot,after_snapshot,rule_snapshot)
   VALUES($1,$2,$3,$4,'DISCIPLINE',$5,$6,$7,$8::jsonb,$9::jsonb,$10::jsonb)`,[decisionId,incident.id,matchId,revision,source.basis,source.reason,source.actorId,JSON.stringify({match,case:incident}),JSON.stringify({case:after,disciplinaryDecisionId:decisionId}),JSON.stringify(source.rules)]);
  await publishMatchUpdate(client,matchId,'match.incident.resolved');await client.query('COMMIT');
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}
