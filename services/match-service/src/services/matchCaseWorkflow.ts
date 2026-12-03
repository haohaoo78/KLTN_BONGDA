import type { PoolClient } from "pg";
import { getPool } from "../lib/db";
import { getPool as disciplinePool } from "../discipline/lib/db";
import { AppError } from "../lib/errors";
import { publishMatchUpdate } from "../realtime/matchRealtime";
import { config } from "../config";
import { readOperationSchedule } from "../scheduling/repositories/matchOperationReadinessRepository";

type Message={matchId:string;tournamentId:string;reporterId:string;teamIds:string[];title:string;caseId?:string;recordId?:string;category?:string};
export async function enqueueCaseWorkflow(client:Pick<PoolClient,'query'>,key:string,message:Message){
 await client.query('INSERT INTO match_case_workflow_outbox(case_id,deduplication_key,payload) VALUES($1,$2,$3::jsonb) ON CONFLICT(deduplication_key) DO NOTHING',[message.caseId,key,JSON.stringify(message)]);
}
export async function enqueueCorrectionWorkflow(client:Pick<PoolClient,'query'>,key:string,message:Message&{recordId:string}){
 await client.query('INSERT INTO match_correction_workflow_outbox(record_id,deduplication_key,payload) VALUES($1,$2,$3::jsonb) ON CONFLICT(deduplication_key) DO NOTHING',[message.recordId,key,JSON.stringify({...message,category:'MATCH_CORRECTION'})]);
}
export async function matchCaseRecords(matchId:string){
 const [cases,decisions,supplements]=await Promise.all([
  getPool().query('SELECT * FROM match_administrative_cases WHERE match_id=$1 ORDER BY created_at DESC',[matchId]),
  getPool().query('SELECT * FROM match_administrative_decisions WHERE match_id=$1 ORDER BY revision DESC',[matchId]),
  getPool().query('SELECT s.* FROM match_case_supplements s JOIN match_administrative_cases c ON c.id=s.case_id WHERE c.match_id=$1 ORDER BY s.created_at',[matchId])]);
 return {cases:cases.rows.map(c=>{const history=decisions.rows.filter(d=>d.case_id===c.id),responses=supplements.rows.filter(s=>s.case_id===c.id);return {...c,decisions:history,supplements:responses,awaitingSupplement:!c.resolved_at&&history[0]?.action==='REQUEST_EVIDENCE'&&!responses.some(s=>s.request_decision_id===history[0]?.id)};})};
}
export async function supplementMatchCase(matchId:string,caseId:string,actorId:string,input:{expectedVersion:number;description:string;evidence?:string}){
 if(!Number.isInteger(input.expectedVersion)||input.expectedVersion<1||typeof input.description!=='string'||input.description.trim().length<5||input.description.length>4000||input.evidence!==undefined&&(typeof input.evidence!=='string'||input.evidence.length>4000))throw new AppError(400,'Nội dung bổ sung và phiên bản yêu cầu không hợp lệ.','INCIDENT_SUPPLEMENT_INVALID');
 const client=await getPool().connect();
 try{
  await client.query('BEGIN');
  const match=(await client.query('SELECT * FROM matches WHERE id=$1 FOR UPDATE',[matchId])).rows[0];
  const incident=(await client.query('SELECT * FROM match_administrative_cases WHERE id=$1 AND match_id=$2 FOR UPDATE',[caseId,matchId])).rows[0];
  if(!match||!incident)throw new AppError(404,'Không tìm thấy hồ sơ của trận.','INCIDENT_NOT_FOUND');
  const prior=(await client.query('SELECT * FROM match_case_supplements WHERE case_id=$1 AND request_version=$2',[caseId,input.expectedVersion])).rows[0];
  if(prior){if(prior.actor_id!==actorId||prior.description!==input.description.trim()||prior.evidence!==(input.evidence?.trim()||null))throw new AppError(409,'Yêu cầu này đã có phản hồi khác.','INCIDENT_SUPPLEMENT_ALREADY_SENT');await client.query('COMMIT');return prior;}
  if(incident.resolved_at||incident.version!==input.expectedVersion)throw new AppError(409,'Hồ sơ đã thay đổi. Tải lại trước khi bổ sung.','ADMINISTRATIVE_VERSION_CONFLICT');
  const request=(await client.query('SELECT * FROM match_administrative_decisions WHERE case_id=$1 ORDER BY revision DESC LIMIT 1',[caseId])).rows[0];
  if(request?.action!=='REQUEST_EVIDENCE')throw new AppError(409,'Hồ sơ không có yêu cầu bổ sung đang mở.','INCIDENT_SUPPLEMENT_NOT_REQUESTED');
  if((await client.query('SELECT id FROM match_case_supplements WHERE request_decision_id=$1',[request.id])).rowCount)throw new AppError(409,'Yêu cầu đã có phản hồi, chờ BTC xem xét.','INCIDENT_SUPPLEMENT_ALREADY_SENT');
  if((await disciplinePool().query('SELECT id FROM disciplinary_decisions WHERE administrative_case_id=$1',[caseId])).rowCount)throw new AppError(409,'Hồ sơ đã có quyết định kỷ luật.','INCIDENT_DISCIPLINE_DECISION_EXISTS');
  const response=(await client.query('INSERT INTO match_case_supplements(case_id,request_decision_id,request_version,actor_id,description,evidence) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[caseId,request.id,input.expectedVersion,actorId,input.description.trim(),input.evidence?.trim()||null])).rows[0];
  await client.query('UPDATE match_administrative_cases SET version=version+1 WHERE id=$1',[caseId]);
  await enqueueCaseWorkflow(client,`case-supplement:${response.id}`,{caseId,matchId,tournamentId:match.tournament_id,reporterId:incident.reported_by,teamIds:[match.home_team_id,match.away_team_id].filter(Boolean),title:'Trọng tài đã bổ sung hồ sơ sự cố'});
  await publishMatchUpdate(client,matchId,'match.incident.supplemented');await client.query('COMMIT');return response;
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}

let processing=false;
export async function processCaseWorkflowDelivery(limit=20){
 if(processing)return 0;processing=true;let completed=0;
 try{for(let n=0;n<limit;n++){
  const client=await getPool().connect();
  try{await client.query('BEGIN');let table='match_case_workflow_outbox';let job=(await client.query('SELECT * FROM match_case_workflow_outbox WHERE completed_at IS NULL AND available_at<=NOW() ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 1')).rows[0];if(!job){table='match_correction_workflow_outbox';job=(await client.query('SELECT * FROM match_correction_workflow_outbox WHERE completed_at IS NULL AND available_at<=NOW() ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 1')).rows[0];}if(!job){await client.query('COMMIT');break;}
   const p=job.payload as Message;
   try{
    const recipients=new Set<string>([p.reporterId]);
    const governance=await fetch(new URL(`/internal/tournaments/${p.tournamentId}/operation-governance`,config.tournamentServiceUrl),{headers:{'x-gateway-internal-key':config.internalApiKey},signal:AbortSignal.timeout(5000)});
    if(!governance.ok)throw new Error('ORGANIZER_LOOKUP_FAILED');const data=await governance.json() as {governance:{organizerUserIds:string[]}};if(!data.governance.organizerUserIds?.length)throw new Error('ORGANIZER_LOOKUP_FAILED');data.governance.organizerUserIds.forEach(id=>recipients.add(id));
    for(const teamId of new Set(p.teamIds.filter(Boolean))){const r=await fetch(new URL(`/internal/teams/${teamId}/captain-notification-recipient`,config.organizationServiceUrl),{headers:{'x-gateway-internal-key':config.internalApiKey},signal:AbortSignal.timeout(5000)});if(!r.ok)throw new Error('CAPTAIN_LOOKUP_FAILED');const v=await r.json() as {userId?:string};if(v.userId)recipients.add(v.userId);}
    const crew=await readOperationSchedule(p.matchId);crew?.crew.forEach(member=>recipients.add(member.refereeId));
    for(const userId of recipients){const r=await fetch(new URL('/internal/notifications',config.notificationServiceUrl),{method:'POST',headers:{'content-type':'application/json','x-internal-api-key':config.internalApiKey},signal:AbortSignal.timeout(5000),body:JSON.stringify({userId,type:'SYSTEM',title:p.title,body:'Hồ sơ của trận đã cập nhật. Xem chi tiết theo quyền được phân công.',data:{category:p.category??'MATCH_INCIDENT',matchId:p.matchId,tournamentId:p.tournamentId,caseId:p.caseId,recordId:p.recordId},idempotencyKey:`${p.recordId?'match-correction':'match-case'}:${job.id}:${userId}`})});if(!r.ok)throw new Error('NOTIFICATION_DELIVERY_FAILED');}
    await client.query(`UPDATE ${table} SET completed_at=NOW(),attempts=attempts+1,error_code=NULL WHERE id=$1`,[job.id]);completed++;
   }catch{await client.query(`UPDATE ${table} SET attempts=attempts+1,error_code='DELIVERY_RETRY_REQUIRED',available_at=NOW()+INTERVAL '30 seconds' WHERE id=$1`,[job.id]);}
   await client.query('COMMIT');
  }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
 }}finally{processing=false;}return completed;
}
