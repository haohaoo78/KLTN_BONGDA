import type {
  Card,
  CardCreateInput,
  Suspension,
  SuspensionCreateInput,
  Complaint,
  ComplaintCreateInput,
  ComplaintUpdateInput,
  DisciplinaryDecision,
  DisciplinaryDecisionCreateInput,
  ComplaintAppeal,
  ComplaintAppealCreateInput,
  ComplaintAppealReviewInput,
  AdministrativeDisciplineBasis,
} from "../models/discipline";
import { AppError } from "../lib/errors";
import { getPool } from "../lib/db";
import { enqueueDisciplineWorkflow } from "../services/disciplineWorkflowDelivery";
import { applyComplaintDecisionEffect } from "../services/complaintDecisionEffect";

async function assertWorkflowOpen(client: import("pg").PoolClient, tournamentId: string) {
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,10))',[tournamentId]);
  if((await client.query('SELECT 1 FROM tournament_operation_completion_fences WHERE tournament_id=$1',[tournamentId])).rowCount)throw new AppError(409,'Giải đang hoặc đã kết thúc; cần quy trình điều chỉnh có thẩm quyền.','TOURNAMENT_COMPLETION_LOCKED');
}

// Cards
function mapCard(row: {
  event_kind?: string | null;
  event_phase?: string | null;
  id: string;
  player_id: string;
  match_id: string;
  tournament_id: string;
  team_id: string;
  card_type: string;
  minute: number | null;
  reason: string | null;
  issued_by: string;
  issued_at: string;
}): Card {
  return {
    eventKind:row.event_kind??null,
    phase:row.event_phase??null,
    id: row.id,
    playerId: row.player_id,
    matchId: row.match_id,
    tournamentId: row.tournament_id,
    teamId: row.team_id,
    cardType: row.card_type as any,
    minute: row.minute,
    reason: row.reason,
    issuedBy: row.issued_by,
    issuedAt: row.issued_at,
  };
}

export async function listCards(
  tournamentId: string,
  playerId?: string,
  teamId?: string,
): Promise<Card[]> {
  const pool = getPool();
  let query = `
    SELECT id, player_id, match_id, tournament_id, team_id, card_type, minute, reason, issued_by, issued_at, event_kind, event_phase
    FROM cards
    WHERE tournament_id = $1 AND voided_at IS NULL
  `;
  const params: unknown[] = [tournamentId];
  let idx = 2;

  if (playerId) {
    query += ` AND player_id = $${idx++}`;
    params.push(playerId);
  }
  if (teamId) {
    query += ` AND team_id = $${idx++}`;
    params.push(teamId);
  }

  query += ` ORDER BY issued_at DESC`;

  const result = await pool.query(query, params);
  return result.rows.map(mapCard);
}

export async function createCard(input: CardCreateInput, issuedBy: string): Promise<Card> {
  const pool = getPool();
  const result = await pool.query(
    `INSERT INTO cards (player_id, match_id, tournament_id, team_id, card_type, minute, reason, issued_by, source_event_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (source_event_id) DO UPDATE SET source_event_id = EXCLUDED.source_event_id
     RETURNING id, player_id, match_id, tournament_id, team_id, card_type, minute, reason, issued_by, issued_at`,
    [
      input.playerId,
      input.matchId,
      input.tournamentId,
      input.teamId,
      input.cardType,
      input.minute ?? null,
      input.reason ?? null,
      issuedBy,
      input.sourceEventId ?? null,
    ],
  );

  return mapCard(result.rows[0]);
}

export async function countUnsuspendedYellowCards(playerId: string, tournamentId: string): Promise<number> {
  const result = await getPool().query<{ count: string }>(
    `SELECT COUNT(*)::text AS count
     FROM cards card
     WHERE card.player_id = $1 AND card.tournament_id = $2
       AND card.card_type = 'YELLOW' AND card.voided_at IS NULL
       AND card.issued_at > COALESCE((
         SELECT MAX(suspension.issued_at)
         FROM suspensions suspension
         WHERE suspension.player_id = $1 AND suspension.tournament_id = $2
           AND suspension.type = 'YELLOW_CARDS'
           AND (suspension.source_card_id IS NULL OR EXISTS (
             SELECT 1 FROM cards source_card
             WHERE source_card.id = suspension.source_card_id AND source_card.voided_at IS NULL
           ))
       ), '-infinity'::timestamptz)`,
    [playerId, tournamentId],
  );
  return Number(result.rows[0]?.count ?? 0);
}

// Suspensions
function mapSuspension(row: {
  projection_key?: string | null;
  scope_stage?: string | null;
  status_reason?: string | null;
  served_match_ids?: string[];
  id: string;
  player_id: string;
  tournament_id: string;
  team_id: string;
  type: string;
  start_date: string;
  end_date: string | null;
  reason: string | null;
  match_id: string | null;
  issued_by: string;
  issued_at: string;
  is_active: boolean;
  matches_suspended: number | null;
}): Suspension {
  return {
    projectionKey: row.projection_key ?? null,
    scopeStage: row.scope_stage ?? null,
    statusReason: row.status_reason ?? null,
    servedMatchIds: row.served_match_ids ?? [],
    id: row.id,
    playerId: row.player_id,
    tournamentId: row.tournament_id,
    teamId: row.team_id,
    type: row.type as any,
    startDate: row.start_date,
    endDate: row.end_date,
    reason: row.reason,
    matchId: row.match_id,
    issuedBy: row.issued_by,
    issuedAt: row.issued_at,
    isActive: row.is_active,
    matchesSuspended: row.matches_suspended,
  };
}

export async function listSuspensions(
  tournamentId: string,
  playerId?: string,
  isActive?: boolean,
): Promise<Suspension[]> {
  const pool = getPool();
  let query = `
    SELECT id, player_id, tournament_id, team_id, type, start_date, end_date, reason, match_id, issued_by, issued_at, is_active, matches_suspended, scope_stage, status_reason, served_match_ids, projection_key
    FROM suspensions
    WHERE tournament_id = $1
  `;
  const params: unknown[] = [tournamentId];
  let idx = 2;

  if (playerId) {
    query += ` AND player_id = $${idx++}`;
    params.push(playerId);
  }
  if (isActive !== undefined) {
    query += ` AND is_active = $${idx++}`;
    params.push(isActive);
  }

  query += ` ORDER BY start_date DESC`;

  const result = await pool.query(query, params);
  return result.rows.map(mapSuspension);
}

export async function findSuspensionById(id: string): Promise<Suspension | null> {
  const pool = getPool();
  const result = await pool.query(
    `SELECT id, player_id, tournament_id, team_id, type, start_date, end_date, reason, match_id, issued_by, issued_at, is_active, matches_suspended, scope_stage, status_reason, served_match_ids, projection_key
     FROM suspensions WHERE id = $1`,
    [id],
  );
  return result.rows[0] ? mapSuspension(result.rows[0]) : null;
}

export async function createSuspension(input: SuspensionCreateInput, issuedBy: string): Promise<Suspension> {
  const pool = getPool();
  const result = await pool.query(
    `INSERT INTO suspensions (player_id, tournament_id, team_id, type, start_date, end_date, reason, match_id, issued_by, source_card_id, matches_suspended)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     ON CONFLICT (source_card_id) DO UPDATE SET source_card_id = EXCLUDED.source_card_id
     RETURNING id, player_id, tournament_id, team_id, type, start_date, end_date, reason, match_id, issued_by, issued_at, is_active, matches_suspended, scope_stage, status_reason, served_match_ids, projection_key`,
    [
      input.playerId,
      input.tournamentId,
      input.teamId,
      input.type,
      input.startDate,
      input.matchesSuspended!=null?null:input.endDate,
      input.reason ?? null,
      input.matchId ?? null,
      issuedBy,
      input.sourceCardId ?? null,
      input.matchesSuspended ?? null,
    ],
  );

  return mapSuspension(result.rows[0]);
}

export async function voidCardBySourceEventId(eventId: string, actorId: string, reason: string): Promise<void> {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const card = await client.query<{ id: string }>(
      `UPDATE cards SET voided_at = NOW(), voided_by = $2, void_reason = $3
       WHERE source_event_id = $1 AND voided_at IS NULL
       RETURNING id`,
      [eventId, actorId, reason],
    );
    if (card.rowCount) {
      await client.query(
        `UPDATE suspensions SET is_active = FALSE, end_date = NOW()
         WHERE source_card_id = $1 AND is_active = TRUE`,
        [card.rows[0].id],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateSuspension(id: string, isActive: boolean, actorId: string, reason: string): Promise<Suspension | null> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const before = (await client.query("SELECT * FROM suspensions WHERE id=$1 FOR UPDATE", [id])).rows[0];
    if (!before) { await client.query("ROLLBACK"); return null; }
    await assertWorkflowOpen(client,before.tournament_id);
    if (!before.match_id) throw new AppError(409, "Án cũ thiếu trận căn cứ; cần đối chiếu có thẩm quyền trước khi gỡ.", "SUSPENSION_SOURCE_REQUIRED");
    if (before.manually_lifted) { await client.query("COMMIT"); return mapSuspension(before); }
    const after = (await client.query(`UPDATE suspensions SET is_active=$2,manually_lifted=NOT $2,
      status_reason='MANUALLY_LIFTED' WHERE id=$1 RETURNING *`, [id, isActive])).rows[0];
    const history = (await client.query(`INSERT INTO suspension_review_history(suspension_id,actor_id,reason,before_snapshot,after_snapshot)
      VALUES($1,$2,$3,$4::jsonb,$5::jsonb) RETURNING id`, [id,actorId,reason,JSON.stringify(before),JSON.stringify(after)])).rows[0];
    await enqueueDisciplineWorkflow(client, `suspension-review:${history.id}`, { tournamentId:before.tournament_id,
      matchId:before.match_id,teamId:before.team_id,playerId:before.player_id,recordId:id,
      category:"SUSPENSION_CHANGED",title:"Án treo giò đã được điều chỉnh",revalidate:true });
    await client.query("COMMIT");
    return mapSuspension(after);
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

// Complaints
function mapComplaint(row: {
  version?:number;
  review_history?:Complaint['reviewHistory'];
  id: string;
  match_id: string;
  tournament_id: string;
  team_id: string;
  submitted_by: string;
  complaint_type: string;
  description: string;
  evidence: string | null;
  status: string;
  submitted_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  decision: string | null;
  decision_reason: string | null;
}): Complaint {
  return {
    version:row.version??1,
    reviewHistory:row.review_history??[],
    id: row.id,
    matchId: row.match_id,
    tournamentId: row.tournament_id,
    teamId: row.team_id,
    submittedBy: row.submitted_by,
    complaintType: row.complaint_type,
    description: row.description,
    evidence: row.evidence,
    status: row.status as any,
    submittedAt: row.submitted_at,
    reviewedBy: row.reviewed_by,
    reviewedAt: row.reviewed_at,
    decision: row.decision,
    decisionReason: row.decision_reason,
  };
}

export async function listComplaints(
  tournamentId: string,
  status?: string,
  teamId?: string,
): Promise<Complaint[]> {
  const pool = getPool();
  let query = `
    SELECT c.*, COALESCE((SELECT json_agg(json_build_object('id',h.id::text,'actorId',h.actor_id,'createdAt',h.created_at,'before',h.before_snapshot,'after',h.after_snapshot) ORDER BY h.id)
      FROM complaint_review_history h WHERE h.complaint_id=c.id),'[]'::json) AS review_history
    FROM complaints c
    WHERE tournament_id = $1
  `;
  const params: unknown[] = [tournamentId];
  let idx = 2;

  if (status) {
    query += ` AND status = $${idx++}`;
    params.push(status);
  }
  if (teamId) {
    query += ` AND team_id = $${idx++}`;
    params.push(teamId);
  }

  query += ` ORDER BY submitted_at DESC`;

  const result = await pool.query(query, params);
  return result.rows.map(mapComplaint);
}

export async function findComplaintById(id: string): Promise<Complaint | null> {
  const pool = getPool();
  const result = await pool.query(
    `SELECT c.*, COALESCE((SELECT json_agg(json_build_object('id',h.id::text,'actorId',h.actor_id,'createdAt',h.created_at,'before',h.before_snapshot,'after',h.after_snapshot) ORDER BY h.id)
      FROM complaint_review_history h WHERE h.complaint_id=c.id),'[]'::json) AS review_history
     FROM complaints c WHERE id = $1`,
    [id],
  );
  return result.rows[0] ? mapComplaint(result.rows[0]) : null;
}

export async function createComplaint(input: ComplaintCreateInput): Promise<Complaint> {
  const client = await getPool().connect();
  try {
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,11))", [`${input.matchId}:${input.teamId}`]);
  const duplicate = (await client.query(`SELECT id FROM complaints WHERE match_id=$1 AND team_id=$2
    AND complaint_type=$3 AND regexp_replace(btrim(description),'\\s+',' ','g')=$4 LIMIT 1`,
    [input.matchId,input.teamId,input.complaintType,input.description.trim().replace(/\s+/g," ")])).rows[0];
  if (duplicate) throw new AppError(409, "Nội dung này đã có hồ sơ khiếu nại. Hãy theo dõi hồ sơ hiện có.", "COMPLAINT_DUPLICATE");
  const result = await client.query(
    `INSERT INTO complaints (match_id, tournament_id, team_id, submitted_by, complaint_type, description, evidence,deadline_snapshot)
     VALUES ($1, $2, $3, $4, $5, $6, $7,$8::jsonb)
     RETURNING id, match_id, tournament_id, team_id, submitted_by, complaint_type, description, evidence, status, submitted_at, reviewed_by, reviewed_at, decision, decision_reason`,
    [
      input.matchId,
      input.tournamentId,
      input.teamId,
      input.submittedBy,
      input.complaintType,
      input.description,
      input.evidence ?? null,
      JSON.stringify(input.deadlineSnapshot??null),
    ],
  );

  const saved = mapComplaint(result.rows[0]);
  await enqueueDisciplineWorkflow(client, `complaint:${saved.id}`, { tournamentId:saved.tournamentId,
    matchId:saved.matchId,teamId:saved.teamId,submittedBy:saved.submittedBy,recordId:saved.id,
    category:"COMPLAINT_SUBMITTED",title:"Có hồ sơ khiếu nại mới" });
  await client.query("COMMIT");
  return saved;
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export async function updateComplaint(id: string, input: ComplaintUpdateInput, reviewedBy?: string): Promise<Complaint | null> {
 const c=await getPool().connect();try{await c.query('BEGIN');const before=(await c.query('SELECT * FROM complaints WHERE id=$1 FOR UPDATE',[id])).rows[0];
 if(!before){await c.query('ROLLBACK');return null;}
 if(!['PENDING','UNDER_REVIEW','NEEDS_SUPPLEMENT'].includes(before.status))throw new AppError(409,'Complaint has already been decided','COMPLAINT_ALREADY_DECIDED');
 if(input.expectedVersion!==undefined&&input.expectedVersion!==before.version)throw new AppError(409,'Hồ sơ vừa thay đổi. Tải lại trước khi xử lý.','COMPLAINT_VERSION_CONFLICT');
 if(before.status===input.status&&before.decision===(input.decision??null)&&before.decision_reason===(input.decisionReason??null)){await c.query('COMMIT');return mapComplaint(before);}
 const { matchOperationNow } = await import('../../services/matchOperationTime');
 const now=await matchOperationNow(before.match_id);
 const effect=await applyComplaintDecisionEffect(c,before,reviewedBy!,input.decisionReason!,input.effect,now);
 const after=(await c.query('UPDATE complaints SET status=$2,decision=$3,decision_reason=$4,reviewed_by=$5,reviewed_at=$6,version=version+1 WHERE id=$1 RETURNING *',[id,input.status,input.decision??null,input.decisionReason??null,reviewedBy,now])).rows[0];
 const history=(await c.query('INSERT INTO complaint_review_history(complaint_id,actor_id,before_snapshot,after_snapshot) VALUES($1,$2,$3::jsonb,$4::jsonb) RETURNING id',[id,reviewedBy,JSON.stringify(before),JSON.stringify({...after,...effect?{effect}:{}})])).rows[0];
 if(['APPROVED','REJECTED','CLOSED'].includes(after.status)){
  const appeal=(await c.query("SELECT * FROM complaint_appeals WHERE complaint_id=$1 AND status='APPROVED' AND final_decision IS NULL FOR UPDATE",[id])).rows[0];
  if(appeal){
   const final={status:after.status,decision:after.decision,decisionReason:after.decision_reason,publishedBy:reviewedBy,publishedAt:now.toISOString(),effect};
   await c.query('UPDATE complaint_appeals SET final_decision=$2::jsonb WHERE id=$1',[appeal.id,JSON.stringify(final)]);
   await c.query('INSERT INTO complaint_review_history(complaint_id,appeal_id,actor_id,before_snapshot,after_snapshot) VALUES($1,$2,$3,$4::jsonb,$5::jsonb)',[id,appeal.id,reviewedBy,JSON.stringify(appeal),JSON.stringify({...appeal,final_decision:final})]);
  }
 }
 await enqueueDisciplineWorkflow(c,`complaint-review:${history.id}`,{tournamentId:before.tournament_id,matchId:before.match_id,teamId:effect?.teamId??before.team_id,playerId:effect?.playerId,submittedBy:before.submitted_by,recordId:id,category:'COMPLAINT_REVIEWED',title:'Khiếu nại đã được cập nhật',revalidate:Boolean(effect)});
 await c.query('COMMIT');return mapComplaint(after);
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}

export async function addComplaintSupplement(id:string,actorId:string,input:{expectedVersion:number;description:string;evidence?:string}):Promise<Complaint>{
 const client=await getPool().connect();
 try{
  await client.query('BEGIN');
  const before=(await client.query('SELECT * FROM complaints WHERE id=$1 FOR UPDATE',[id])).rows[0];
  if(!before)throw new AppError(404,'Không tìm thấy khiếu nại.','COMPLAINT_NOT_FOUND');
  const prior=await client.query(`SELECT id FROM complaint_review_history WHERE complaint_id=$1 AND actor_id=$2
    AND before_snapshot->>'version'=$3 AND after_snapshot->'supplement'->>'description'=$4
    AND (after_snapshot->'supplement'->>'evidence') IS NOT DISTINCT FROM $5::text LIMIT 1`,[id,actorId,String(input.expectedVersion),input.description,input.evidence??null]);
  if(prior.rowCount){await client.query('COMMIT');return mapComplaint(before);}
  if(before.status!=='NEEDS_SUPPLEMENT')throw new AppError(409,'Hồ sơ hiện không chờ bổ sung.','COMPLAINT_SUPPLEMENT_NOT_REQUESTED');
  if(before.version!==input.expectedVersion)throw new AppError(409,'Yêu cầu bổ sung đã thay đổi. Tải lại hồ sơ.','COMPLAINT_VERSION_CONFLICT');
  const after=(await client.query(`UPDATE complaints SET status='UNDER_REVIEW',version=version+1,
    reviewed_by=NULL,reviewed_at=NULL,decision=NULL,decision_reason=NULL WHERE id=$1 RETURNING *`,[id])).rows[0];
  const supplement={description:input.description,evidence:input.evidence??null,submittedBy:actorId};
  await client.query('INSERT INTO complaint_review_history(complaint_id,actor_id,before_snapshot,after_snapshot) VALUES($1,$2,$3::jsonb,$4::jsonb)',[id,actorId,JSON.stringify(before),JSON.stringify({...after,supplement})]);
  await enqueueDisciplineWorkflow(client,`complaint-supplement:${id}:${input.expectedVersion}`,{tournamentId:before.tournament_id,matchId:before.match_id,teamId:before.team_id,submittedBy:actorId,recordId:id,category:'COMPLAINT_SUPPLEMENTED',title:'Đội đã bổ sung hồ sơ khiếu nại'});
  await client.query('COMMIT');return mapComplaint(after);
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}

type ComplaintAppealRow = {
  id: string; complaint_id: string; submitted_by: string; description: string; evidence: string | null;
  status: string; submitted_at: string; reviewed_by: string | null; reviewed_at: string | null; decision_reason: string | null;
  original_decision: ComplaintAppeal["originalDecision"];
  final_decision?:Record<string,unknown>|null;
};

function mapComplaintAppeal(row: ComplaintAppealRow): ComplaintAppeal {
  return {
    id: row.id, complaintId: row.complaint_id, submittedBy: row.submitted_by,
    description: row.description, evidence: row.evidence, status: row.status as ComplaintAppeal["status"],
    submittedAt: row.submitted_at, reviewedBy: row.reviewed_by, reviewedAt: row.reviewed_at,
    decisionReason: row.decision_reason, originalDecision: row.original_decision,
    finalDecision:row.final_decision??null,
  };
}

const complaintAppealColumns = `id, complaint_id, submitted_by, description, evidence, status,
  submitted_at, reviewed_by, reviewed_at, decision_reason, original_decision, final_decision`;

export async function findComplaintAppeal(id: string): Promise<ComplaintAppeal | null> {
  const result = await getPool().query<ComplaintAppealRow>(
    `SELECT ${complaintAppealColumns} FROM complaint_appeals WHERE id = $1`, [id],
  );
  return result.rows[0] ? mapComplaintAppeal(result.rows[0]) : null;
}

export async function findComplaintAppealByComplaintId(complaintId: string): Promise<ComplaintAppeal | null> {
  const result = await getPool().query<ComplaintAppealRow>(
    `SELECT ${complaintAppealColumns} FROM complaint_appeals WHERE complaint_id = $1`, [complaintId],
  );
  return result.rows[0] ? mapComplaintAppeal(result.rows[0]) : null;
}

export async function listComplaintAppeals(tournamentId: string, status?: string): Promise<ComplaintAppeal[]> {
  const values: unknown[] = [tournamentId];
  let query = `SELECT appeal.id, appeal.complaint_id, appeal.submitted_by, appeal.description, appeal.evidence,
    appeal.status, appeal.submitted_at, appeal.reviewed_by, appeal.reviewed_at, appeal.decision_reason, appeal.original_decision,appeal.final_decision
    FROM complaint_appeals appeal
    JOIN complaints complaint ON complaint.id = appeal.complaint_id
    WHERE complaint.tournament_id = $1`;
  if (status) { values.push(status); query += ` AND appeal.status = $2`; }
  query += ` ORDER BY appeal.submitted_at DESC`;
  const result = await getPool().query<ComplaintAppealRow>(query, values);
  return result.rows.map(mapComplaintAppeal);
}

export async function createComplaintAppeal(input: ComplaintAppealCreateInput): Promise<ComplaintAppeal> {
  const client=await getPool().connect();
  try {
  await client.query('BEGIN');
  const complaint=(await client.query('SELECT * FROM complaints WHERE id=$1 FOR UPDATE',[input.complaintId])).rows[0];
  if(!complaint||!['APPROVED','REJECTED','CLOSED'].includes(complaint.status))throw new AppError(409,'Hồ sơ chưa có quyết định để kháng nghị.','COMPLAINT_NOT_APPEALABLE');
  const result = await client.query<ComplaintAppealRow>(
    `INSERT INTO complaint_appeals (complaint_id, submitted_by, description, evidence,deadline_snapshot,original_decision)
     VALUES ($1, $2, $3, $4,$5::jsonb,$6::jsonb) RETURNING ${complaintAppealColumns}`,
    [input.complaintId, input.submittedBy, input.description.trim(), input.evidence ?? null,JSON.stringify(input.deadlineSnapshot??null),JSON.stringify({status:complaint.status,reviewedBy:complaint.reviewed_by,reviewedAt:complaint.reviewed_at,decision:complaint.decision,decisionReason:complaint.decision_reason})],
  );
  const saved=mapComplaintAppeal(result.rows[0]);
  await enqueueDisciplineWorkflow(client,`appeal:${saved.id}`,{tournamentId:complaint.tournament_id,matchId:complaint.match_id,teamId:complaint.team_id,submittedBy:input.submittedBy,recordId:saved.id,category:'APPEAL_SUBMITTED',title:'Có hồ sơ kháng nghị mới'});
  await client.query('COMMIT');return saved;
  }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}

export async function updateComplaintAppeal(
  id: string, input: ComplaintAppealReviewInput, reviewedBy: string,
): Promise<ComplaintAppeal | null> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const reference=(await client.query('SELECT complaint_id FROM complaint_appeals WHERE id=$1',[id])).rows[0];
    if(!reference){await client.query('ROLLBACK');return null;}
    await client.query('SELECT id FROM complaints WHERE id=$1 FOR UPDATE',[reference.complaint_id]);
    const current = await client.query<ComplaintAppealRow & { tournament_id: string; team_id: string; complaint_status: string }>(
      `SELECT appeal.id, appeal.complaint_id, appeal.submitted_by, appeal.description, appeal.evidence,
        appeal.status, appeal.submitted_at, appeal.reviewed_by, appeal.reviewed_at, appeal.decision_reason, appeal.original_decision,appeal.final_decision,
        complaint.tournament_id, complaint.team_id, complaint.status AS complaint_status
       FROM complaint_appeals appeal JOIN complaints complaint ON complaint.id = appeal.complaint_id
       WHERE appeal.id = $1 FOR UPDATE OF appeal, complaint`, [id],
    );
    if (!current.rows[0] || current.rows[0].status !== "PENDING") {
      await client.query("ROLLBACK");
      return null;
    }
    const row = current.rows[0];
    let originalDecision: Record<string, unknown> | null = row.original_decision;
    if (input.status === "APPROVED") {
      if (!["APPROVED", "REJECTED", "CLOSED"].includes(row.complaint_status)) {
        await client.query("ROLLBACK");
        return null;
      }
      const original = await client.query(
        `SELECT status, reviewed_by, reviewed_at, decision, decision_reason FROM complaints WHERE id = $1`,
        [row.complaint_id],
      );
      originalDecision = row.original_decision ?? original.rows[0] ?? null;
      const originalComplaint=(await client.query('SELECT * FROM complaints WHERE id=$1',[row.complaint_id])).rows[0];
      if(originalComplaint)await client.query('INSERT INTO complaint_review_history(complaint_id,appeal_id,actor_id,before_snapshot,after_snapshot) VALUES($1,$2,$3,$4::jsonb,$5::jsonb)',[row.complaint_id,id,reviewedBy,JSON.stringify(originalComplaint),JSON.stringify({...originalComplaint,status:'UNDER_REVIEW',reviewed_by:null,reviewed_at:null,decision:null,decision_reason:null})]);
    }
    const matchId=(await client.query('SELECT match_id FROM complaints WHERE id=$1',[row.complaint_id])).rows[0].match_id;
    const {matchOperationNow}=await import('../../services/matchOperationTime');
    const publishedAt=await matchOperationNow(matchId);
    const finalDecision=input.status==='REJECTED'?{outcome:'UPHELD',status:row.complaint_status,originalDecision,decisionReason:input.decisionReason,publishedBy:reviewedBy,publishedAt:publishedAt.toISOString(),effect:null}:null;
    const updated = await client.query<ComplaintAppealRow>(
      `UPDATE complaint_appeals SET status = $2, decision_reason = $3, reviewed_by = $4,
        reviewed_at = $6, original_decision = $5::jsonb,final_decision=$7::jsonb
       WHERE id = $1 AND status = 'PENDING' RETURNING ${complaintAppealColumns}`,
      [id, input.status, input.decisionReason.trim(), reviewedBy, originalDecision ? JSON.stringify(originalDecision) : null,publishedAt,finalDecision?JSON.stringify(finalDecision):null],
    );
    if (input.status === "APPROVED") {
      await client.query(
        `UPDATE complaints SET status = 'UNDER_REVIEW', version=version+1, reviewed_by = NULL, reviewed_at = NULL,
          decision = NULL, decision_reason = NULL WHERE id = $1`, [row.complaint_id],
      );
    }
    await client.query('INSERT INTO complaint_review_history(complaint_id,appeal_id,actor_id,before_snapshot,after_snapshot) VALUES($1,$2,$3,$4::jsonb,$5::jsonb)',[row.complaint_id,id,reviewedBy,JSON.stringify(row),JSON.stringify(updated.rows[0])]);
    const source=(await client.query('SELECT match_id FROM complaints WHERE id=$1',[row.complaint_id])).rows[0];
    await enqueueDisciplineWorkflow(client,`appeal-review:${id}`,{tournamentId:row.tournament_id,matchId:source.match_id,teamId:row.team_id,submittedBy:row.submitted_by,recordId:id,category:'APPEAL_REVIEWED',title:'Kháng nghị đã có quyết định xem xét'});
    await client.query("COMMIT");
    return updated.rows[0] ? mapComplaintAppeal(updated.rows[0]) : null;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

// Disciplinary Decisions
function mapDisciplinaryDecision(row: {
  match_id?:string|null;
  team_id?:string|null;
  administrative_case_id?:string|null;
  id: string;
  complaint_id: string | null;
  player_id: string | null;
  action: string;
  additional_matches_suspended: number | null;
  start_date: string | null;
  end_date: string | null;
  issued_by: string;
  issued_at: string;
  notes: string | null;
  suspension_id: string | null;
}): DisciplinaryDecision {
  return {
      matchId:row.match_id??null,teamId:row.team_id??null,
    administrativeCaseId:row.administrative_case_id??null,
    id: row.id,
    complaintId: row.complaint_id,
    playerId: row.player_id,
    action: row.action,
    additionalMatchesSuspended: row.additional_matches_suspended,
    startDate: row.start_date,
    endDate: row.end_date,
    issuedBy: row.issued_by,
    issuedAt: row.issued_at,
    notes: row.notes,
    suspensionId: row.suspension_id,
  };
}

export async function createDisciplinaryDecision(
  input: DisciplinaryDecisionCreateInput,
  issuedBy: string,
  suspension?: SuspensionCreateInput,
  basis?:AdministrativeDisciplineBasis,
): Promise<DisciplinaryDecision> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const complaint=basis?{tournament_id:basis.tournamentId,match_id:basis.matchId,team_id:basis.teamId,submitted_by:basis.submittedBy}:(await client.query('SELECT * FROM complaints WHERE id=$1 FOR UPDATE',[input.complaintId])).rows[0];
    if(!complaint||!basis&&complaint.status!=='APPROVED')throw new AppError(409,'Hồ sơ chưa có kết luận chấp thuận.','DISCIPLINE_COMPLAINT_NOT_APPROVED');
    await assertWorkflowOpen(client,complaint.tournament_id);
    const prior=(await client.query(`SELECT * FROM disciplinary_decisions WHERE ${basis?'administrative_case_id':'complaint_id'}=$1 AND player_id IS NOT DISTINCT FROM $2::uuid ORDER BY issued_at LIMIT 1`,[basis?.caseId??input.complaintId,input.playerId??null])).rows[0];
    if(prior){
      const text=(value:unknown)=>typeof value==='string'?value.trim().replace(/\s+/g,' '):null;
      const date=(value:unknown)=>value?new Date(value as string).toISOString():null;
      if(basis&&prior.team_id!==basis.teamId||text(prior.action)!==text(input.action)||text(prior.notes)!==text(input.notes)||prior.additional_matches_suspended!==(input.additionalMatchesSuspended??null)||date(prior.start_date)!==date(input.startDate)||date(prior.end_date)!==date(input.endDate))throw new AppError(409,'Đã có quyết định cho đối tượng trong hồ sơ. Không ban hành án thứ hai cho cùng sự việc.','DISCIPLINE_DECISION_EXISTS');
      await client.query('COMMIT');return mapDisciplinaryDecision(prior);
    }
    if(basis?.resolvedAt)throw new AppError(409,'Hồ sơ sự cố đã được giải quyết.','INCIDENT_ALREADY_RESOLVED');
    let suspensionId: string | null = null;
    if (suspension) {
      const other=(await client.query(`SELECT id FROM suspensions WHERE tournament_id=$1 AND player_id=$2
        AND is_active AND (end_date IS NULL OR end_date>NOW()) LIMIT 1`,[suspension.tournamentId,suspension.playerId])).rows[0];
      if(other)throw new AppError(409,'Cầu thủ đang có án khác. Cần đối chiếu quy trình thi hành nhiều án; không tự áp thêm án đồng thời.','CONCURRENT_DISCIPLINE_REVIEW_REQUIRED');
      const createdSuspension = await client.query<{ id: string }>(
        `INSERT INTO suspensions (player_id, tournament_id, team_id, type, start_date, end_date, reason, match_id, issued_by, source_card_id, matches_suspended,scope_stage,rule_snapshot)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11,$12,$13::jsonb)
         RETURNING id`,
        [
          suspension.playerId,
          suspension.tournamentId,
          suspension.teamId,
          suspension.type,
          suspension.startDate,
          suspension.endDate,
          suspension.reason ?? null,
          suspension.matchId ?? null,
          issuedBy,
          suspension.sourceCardId ?? null,
          suspension.matchesSuspended ?? null,
          suspension.scopeStage??null,JSON.stringify(suspension.ruleSnapshot??null),
        ],
      );
      suspensionId = createdSuspension.rows[0].id;
    }
    const result=await client.query(`INSERT INTO disciplinary_decisions(complaint_id,player_id,action,additional_matches_suspended,start_date,end_date,issued_by,notes,suspension_id,case_snapshot,administrative_case_id,tournament_id,match_id,team_id)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12,$13,$14) RETURNING *`,[input.complaintId??null,input.playerId??null,input.action.trim(),input.additionalMatchesSuspended??null,input.startDate??null,input.endDate??null,issuedBy,input.notes?.trim(),suspensionId,JSON.stringify(basis?{case:basis.snapshot,rules:basis.rules}:complaint),basis?.caseId??null,complaint.tournament_id,complaint.match_id,suspension?.teamId??complaint.team_id]);
    await enqueueDisciplineWorkflow(client,`disciplinary-decision:${result.rows[0].id}`,{tournamentId:complaint.tournament_id,matchId:complaint.match_id,teamId:suspension?.teamId??complaint.team_id,playerId:input.playerId,submittedBy:complaint.submitted_by,recordId:result.rows[0].id,category:'DISCIPLINARY_DECISION',title:'BTC đã ban hành quyết định kỷ luật',revalidate:Boolean(suspension),...(basis?{sourceCase:{id:basis.caseId,version:basis.version,actorId:issuedBy,basis:input.notes!,reason:input.action,rules:basis.rules}}:{})});
    await client.query("COMMIT");
    return mapDisciplinaryDecision({ ...result.rows[0], suspension_id: suspensionId });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

export async function listDisciplinaryDecisions(tournamentId: string, playerId?: string): Promise<DisciplinaryDecision[]> {
  const pool = getPool();
  let query = `
      SELECT d.id, d.complaint_id, d.administrative_case_id,d.player_id, d.action, d.additional_matches_suspended, d.start_date, d.end_date, d.issued_by, d.issued_at, d.notes, d.suspension_id,COALESCE(d.match_id,c.match_id) AS match_id,COALESCE(d.team_id,c.team_id) AS team_id
    FROM disciplinary_decisions d
    LEFT JOIN complaints c ON c.id = d.complaint_id
    WHERE COALESCE(d.tournament_id,c.tournament_id) = $1
  `;
  const params: unknown[] = [tournamentId];

  if (playerId) {
    query += ` AND d.player_id = $2`;
    params.push(playerId);
  }

  query += ` ORDER BY d.issued_at DESC`;

  const result = await pool.query(query, params);
  return result.rows.map(mapDisciplinaryDecision);
}
