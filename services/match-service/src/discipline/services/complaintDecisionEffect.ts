import type { PoolClient } from "pg";
import { AppError } from "../lib/errors";
import type { ComplaintDecisionEffect } from "../models/discipline";
const terms=(row:Record<string,any>)=>({matchesSuspended:row.matches_suspended??null,startDate:new Date(row.start_date).toISOString(),endDate:row.end_date?new Date(row.end_date).toISOString():null,scopeStage:row.scope_stage??null});

/** Explicit administrative effects only; accepting/reopening a complaint never changes a sanction by itself. */
export async function applyComplaintDecisionEffect(client:PoolClient,complaint:Record<string,any>,actorId:string,reason:string,effect:ComplaintDecisionEffect|undefined,now:Date){
 if(!effect||effect.type==='NONE')return null;
 if(!['LIFT_SUSPENSION','REPLACE_SUSPENSION'].includes(effect.type)||typeof effect.suspensionId!=='string'||!(/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(effect.suspensionId)))throw new AppError(400,'Biện pháp xử lý án không hợp lệ.','COMPLAINT_EFFECT_INVALID');
 const old=(await client.query(`SELECT s.* FROM suspensions s WHERE s.id=$1 AND s.tournament_id=$2
  AND (s.match_id=$3 OR EXISTS(SELECT 1 FROM disciplinary_decisions d WHERE d.suspension_id=s.id AND d.complaint_id=$4)) FOR UPDATE`,[effect.suspensionId,complaint.tournament_id,complaint.match_id,complaint.id])).rows[0];
 if(!old)throw new AppError(409,'Án không thuộc sự việc đang được giải quyết.','COMPLAINT_SANCTION_SCOPE_MISMATCH');
 if(!old.is_active)throw new AppError(409,'Án đã hết hiệu lực hoặc đã có quyết định thay thế.','SUSPENSION_NOT_ACTIVE');
 let replacementId:string|null=null,decisionId:string|null=null,replacementTerms:ReturnType<typeof terms>|null=null;
 if(effect.type==='REPLACE_SUSPENSION'){
  const count=effect.remainingMatches,hasCount=count!==undefined,hasDates=effect.startDate!==undefined||effect.endDate!==undefined;
  if(hasCount===hasDates||hasCount&&(!Number.isInteger(count)||Number(count)<1)||hasDates&&(typeof effect.startDate!=='string'||typeof effect.endDate!=='string'||!Number.isFinite(Date.parse(effect.startDate))||!Number.isFinite(Date.parse(effect.endDate))||Date.parse(effect.startDate)>=Date.parse(effect.endDate)))throw new AppError(400,'Chọn số trận còn phải chấp hành hoặc khoảng thời gian hợp lệ.','COMPLAINT_REPLACEMENT_INVALID');
  if((await client.query(`SELECT id FROM suspensions WHERE tournament_id=$1 AND player_id=$2 AND id<>$3
    AND is_active AND (end_date IS NULL OR end_date>NOW()) LIMIT 1`,[old.tournament_id,old.player_id,old.id])).rowCount)throw new AppError(409,'Còn án khác cần đối chiếu cách thi hành đồng thời.','CONCURRENT_DISCIPLINE_REVIEW_REQUIRED');
  const replacement=(await client.query(`INSERT INTO suspensions(player_id,tournament_id,team_id,type,start_date,end_date,reason,match_id,issued_by,matches_suspended,scope_stage,rule_snapshot)
    VALUES($1,$2,$3,'DISCIPLINARY',$4,$5,$6,$7,$8,$9,$10,$11::jsonb) RETURNING *`,[old.player_id,old.tournament_id,old.team_id,hasCount?now:effect.startDate,hasCount?null:effect.endDate,reason,old.match_id,actorId,hasCount?count:null,old.scope_stage,JSON.stringify(old.rule_snapshot??null)])).rows[0];
  replacementId=replacement.id;replacementTerms=terms(replacement);
  decisionId=(await client.query(`INSERT INTO disciplinary_decisions(complaint_id,player_id,action,additional_matches_suspended,start_date,end_date,issued_by,notes,suspension_id,case_snapshot,tournament_id,match_id,team_id,supersedes_suspension_id)
    VALUES($1,$2,'Điều chỉnh án theo quyết định giải quyết hồ sơ',$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13) RETURNING id`,[complaint.id,old.player_id,hasCount?count:null,hasCount?null:effect.startDate,hasCount?null:effect.endDate,actorId,reason,replacementId,JSON.stringify({complaint,originalSanction:old}),old.tournament_id,complaint.match_id,old.team_id,old.id])).rows[0].id;
 }
 const after=(await client.query("UPDATE suspensions SET is_active=FALSE,manually_lifted=TRUE,status_reason='MANUALLY_LIFTED' WHERE id=$1 RETURNING *",[old.id])).rows[0];
 await client.query('INSERT INTO suspension_review_history(suspension_id,actor_id,reason,before_snapshot,after_snapshot) VALUES($1,$2,$3,$4::jsonb,$5::jsonb)',[old.id,actorId,reason,JSON.stringify(old),JSON.stringify({...after,replacementSuspensionId:replacementId,replacementDecisionId:decisionId,complaintId:complaint.id})]);
 return {type:effect.type,suspensionId:old.id,replacementSuspensionId:replacementId,replacementDecisionId:decisionId,playerId:old.player_id,teamId:old.team_id,originalTerms:terms(old),replacementTerms};
}
