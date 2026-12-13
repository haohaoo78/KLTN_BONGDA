import { getPool } from "../lib/db";
import { AppError } from "../lib/errors";
import type { PoolClient } from "pg";
import { enqueueOrganizationNotification } from "./organizationNotificationOutboxRepository";

export type RegistrationChangeKind = "APPROVED_AMENDMENT" | "LOCKED_PLAYER_ADDITION";
export type RegistrationChangeRequest = {
  id: string; registrationId: string; requestKind: RegistrationChangeKind; status: string;
  baseVersion: number; previousRoster: Array<Record<string, unknown>>; proposedRoster: Array<Record<string, unknown>>;
  reason: string; requestedBy: string; desiredDecision: string | null; decidedBy: string | null;
  decisionNote: string | null; createdAt: string; decidedAt: string | null; effectiveAt: string | null;
};
const map = (r: Record<string, unknown>): RegistrationChangeRequest => ({
  id: String(r.id), registrationId: String(r.registration_id), requestKind: r.request_kind as RegistrationChangeKind,
  status: String(r.status), baseVersion: Number(r.base_version), previousRoster: r.previous_roster as Array<Record<string, unknown>>,
  proposedRoster: r.proposed_roster as Array<Record<string, unknown>>, reason: String(r.reason), requestedBy: String(r.requested_by),
  desiredDecision: r.desired_decision ? String(r.desired_decision) : null, decidedBy: r.decided_by ? String(r.decided_by) : null,
  decisionNote: r.decision_note ? String(r.decision_note) : null, createdAt: new Date(String(r.created_at)).toISOString(),
  decidedAt: r.decided_at ? new Date(String(r.decided_at)).toISOString() : null,
  effectiveAt: r.effective_at ? new Date(String(r.effective_at)).toISOString() : null,
});

export async function getChangeRequestRegistration(id: string) {
  const r = await getPool().query(`SELECT id,team_id,tournament_id,status,version,submitted_roster FROM team_registrations WHERE id=$1`, [id]);
  return r.rows[0] ?? null;
}
export async function createRegistrationChangeRequest(input: {
  registrationId: string; requestKind: RegistrationChangeKind; requestedBy: string; reason: string;
  proposedRoster: Array<Record<string, unknown>>;
  expectedVersion?: number;
}) {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const q = await client.query(`SELECT id,team_id,tournament_id,status,version,submitted_roster FROM team_registrations WHERE id=$1 FOR UPDATE`, [input.registrationId]);
    if (!q.rowCount) throw new AppError(404, "Không tìm thấy hồ sơ đăng ký", "REGISTRATION_NOT_FOUND");
    const r = q.rows[0];
    if (r.status !== "APPROVED") throw new AppError(409, "Chỉ hồ sơ đã được duyệt mới được gửi đề xuất thay đổi", "REGISTRATION_NOT_APPROVED");
    if (input.expectedVersion !== undefined && Number(r.version) !== input.expectedVersion) {
      throw new AppError(409, "Danh sách đã thay đổi. Hãy tải lại trước khi gửi yêu cầu.", "CHANGE_REQUEST_VERSION_CONFLICT");
    }
    const previous = Array.isArray(r.submitted_roster) ? r.submitted_roster as Array<Record<string, unknown>> : [];
    const oldIds = previous.map((x) => String(x.playerId ?? x.player_id ?? "")).filter(Boolean).sort();
    const newIds = input.proposedRoster.map((x) => String(x.playerId ?? x.player_id ?? "")).filter(Boolean).sort();
    if (!newIds.length || new Set(newIds).size !== newIds.length) throw new AppError(400, "Roster đề xuất phải có cầu thủ hợp lệ, không trùng", "INVALID_PROPOSED_ROSTER");
    if (input.requestKind === "LOCKED_PLAYER_ADDITION" && (newIds.length !== oldIds.length + 1 || oldIds.some((id) => !newIds.includes(id))))
      throw new AppError(400, "Sau khi khóa roster chỉ được đề xuất bổ sung đúng một cầu thủ", "LOCKED_ROSTER_ADDITION_ONLY");
    const proposed = input.requestKind === "LOCKED_PLAYER_ADDITION"
      ? [...previous, ...input.proposedRoster.filter(player => !oldIds.includes(String(player.playerId)))]
      : input.proposedRoster;
    const changed = await client.query(`INSERT INTO team_registration_change_requests
      (registration_id,request_kind,base_version,previous_roster,proposed_roster,reason,requested_by)
      VALUES($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7) RETURNING *`,
      [input.registrationId,input.requestKind,r.version,JSON.stringify(previous),JSON.stringify(proposed),input.reason.trim(),input.requestedBy]);
    await client.query(`INSERT INTO team_registration_change_request_events(request_id,event_type,actor_id,note) VALUES($1,'REQUESTED',$2,$3)`, [changed.rows[0].id,input.requestedBy,input.reason.trim()]);
    await client.query("COMMIT"); return map(changed.rows[0]);
  } catch (e) { await client.query("ROLLBACK"); if ((e as { code?: string }).code === "23505") throw new AppError(409,"Đã có yêu cầu thay đổi roster đang chờ xử lý","CHANGE_REQUEST_ALREADY_OPEN"); throw e; }
  finally { client.release(); }
}
export async function listRegistrationChangeRequests(tournamentId: string) {
  const r = await getPool().query(`SELECT cr.* FROM team_registration_change_requests cr JOIN team_registrations tr ON tr.id=cr.registration_id WHERE tr.tournament_id=$1 ORDER BY (cr.status IN ('PENDING','PROCESSING')) DESC,cr.created_at DESC`, [tournamentId]);
  return r.rows.map(map);
}
export async function listRegistrationChangeRequestsForRegistration(registrationId: string) {
  const r = await getPool().query(`SELECT * FROM team_registration_change_requests WHERE registration_id=$1 ORDER BY created_at DESC`,[registrationId]);
  return r.rows.map(map);
}
export async function getRegistrationChangeRequestById(id: string) {
  const r = await getPool().query(`SELECT * FROM team_registration_change_requests WHERE id=$1`,[id]);
  return r.rows[0] ? map(r.rows[0]) : null;
}
export async function resetRegistrationChangeDecision(id: string, actorId: string, note: string) {
  await getPool().query(
    `WITH reset AS (
       UPDATE team_registration_change_requests SET status='PENDING',desired_decision=NULL,decided_by=NULL,decision_note=NULL
       WHERE id=$1 AND status='PROCESSING' AND desired_decision='APPROVED' RETURNING id
     )
     INSERT INTO team_registration_change_request_events(request_id,event_type,actor_id,note)
     SELECT id,'DECISION_RETRYABLE',$2,$3 FROM reset`,
    [id,actorId,note.slice(0,2000)],
  );
}
export async function decideRegistrationChangeRequest(input: { id: string; actorId: string; decision: "APPROVED" | "REJECTED"; note: string }) {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(`SELECT cr.*,tr.status AS registration_status,tr.version AS registration_version,tr.submitted_roster AS current_roster,tr.tournament_id,tr.team_id
      FROM team_registration_change_requests cr JOIN team_registrations tr ON tr.id=cr.registration_id WHERE cr.id=$1 FOR UPDATE OF cr,tr`, [input.id]);
    if (!result.rowCount) throw new AppError(404,"Không tìm thấy yêu cầu thay đổi","CHANGE_REQUEST_NOT_FOUND");
    const r = result.rows[0];
    if (r.status === input.decision) { await client.query("COMMIT"); return map(r); }
    if (r.status === "PROCESSING" && r.desired_decision === input.decision) { await client.query("COMMIT"); return map(r); }
    if (r.status !== "PENDING") throw new AppError(409,"Yêu cầu đã được xử lý hoặc đang được xử lý","CHANGE_REQUEST_NOT_PENDING");
    if (input.decision === "APPROVED" && (r.registration_status !== "APPROVED" || Number(r.registration_version) !== Number(r.base_version))) throw new AppError(409,"Hồ sơ đã thay đổi. Không thể áp dụng danh sách cũ; hãy từ chối và ghi rõ lý do.","CHANGE_REQUEST_VERSION_CONFLICT");
    const pending = await client.query(`UPDATE team_registration_change_requests SET status='PROCESSING',desired_decision=$2,decided_by=$3,decision_note=$4 WHERE id=$1 AND status='PENDING' RETURNING *`,[input.id,input.decision,input.actorId,input.note.trim()]);
    await client.query(`INSERT INTO team_registration_change_request_events(request_id,event_type,actor_id,note) VALUES($1,$2,$3,$4)`,[input.id,input.decision==="APPROVED"?"APPROVAL_STARTED":"REJECTION_STARTED",input.actorId,input.note.trim()]);
    await client.query("COMMIT"); return map(pending.rows[0]);
  } catch(e) { await client.query("ROLLBACK"); throw e; } finally { client.release(); }
}
async function insertApprovedLockedRosterPlayer(client: PoolClient, request: {
  team_id: string; tournament_id: string;
  current_roster: Array<Record<string, unknown>>; proposed_roster: Array<Record<string, unknown>>;
}, actorId: string) {
  const playerId = (entry: Record<string, unknown>) => String(entry.playerId ?? entry.player_id ?? "");
  const oldIds = new Set(request.current_roster.map(playerId));
  const proposedIds = new Set(request.proposed_roster.map(playerId));
  const added = request.proposed_roster.filter(entry => !oldIds.has(playerId(entry)));
  if (added.length !== 1 || proposedIds.size !== oldIds.size + 1 || [...oldIds].some(id => !proposedIds.has(id))) {
    throw new AppError(409, "Sau khi khóa chỉ được thêm một cầu thủ, không sửa hoặc loại cầu thủ cũ.", "LOCKED_ROSTER_ADDITION_ONLY");
  }
  const player = added[0];
  const jersey = player.jerseyNumber ?? player.proposedJerseyNumber ?? null;
  if (jersey != null && request.current_roster.some(entry => Number(entry.jerseyNumber ?? entry.proposedJerseyNumber) === Number(jersey))) {
    throw new AppError(409, "Số áo cầu thủ bổ sung đã có trong danh sách chính thức.", "DUPLICATE_TOURNAMENT_JERSEY");
  }
  if (player.isGoalkeeper === true && request.current_roster.some(entry => entry.isGoalkeeper === true && entry.lineupRole === "STARTER")) {
    throw new AppError(409, "Danh sách đã có thủ môn đá chính. Không thể thay đổi vai trò đã khóa.", "STARTING_GOALKEEPER_ALREADY_SET");
  }
  return [...request.current_roster, await upsertApprovedRosterPlayer(client, request, player, actorId)];
}

async function upsertApprovedRosterPlayer(client: PoolClient, scope: { team_id: string; tournament_id: string }, player: Record<string, unknown>, actorId: string) {
  const playerId = String(player.playerId ?? player.player_id ?? "");
  const jersey = player.jerseyNumber ?? player.proposedJerseyNumber ?? null;
  const identity = await client.query<{ user_id: string; student_id: string | null }>(
    `SELECT p.user_id, p.student_id FROM players p
     JOIN tournament_player_invitations i ON i.player_id=p.id AND i.team_id=p.team_id AND i.player_user_id=p.user_id
     WHERE p.id=$1 AND p.team_id=$2 AND p.left_at IS NULL AND i.id=$3 AND i.tournament_id=$4 AND i.status='ACCEPTED'
     FOR SHARE OF p,i`,
    [playerId, scope.team_id, player.invitationId, scope.tournament_id],
  );
  if (!identity.rowCount) throw new AppError(409, "Cầu thủ không còn là thành viên hợp lệ đã xác nhận lời mời.", "ROSTER_INVITATION_NOT_ACCEPTED");
  const { user_id: userId, student_id: studentId } = identity.rows[0];
  await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [`tournament-roster:${scope.tournament_id}:${userId}`]);
  const duplicate = await client.query(
    `SELECT 1 FROM rosters r JOIN team_registrations tr ON tr.team_id=r.team_id AND tr.tournament_id=r.tournament_id
     JOIN players p ON p.id=r.player_id
     WHERE r.tournament_id=$1 AND r.team_id<>$2 AND tr.status IN ('PENDING','APPROVED')
       AND (p.user_id=$3 OR (NULLIF(BTRIM($4::text),'') IS NOT NULL AND LOWER(BTRIM(p.student_id))=LOWER(BTRIM($4::text))))
     LIMIT 1`, [scope.tournament_id, scope.team_id, userId, studentId],
  );
  if (duplicate.rowCount) throw new AppError(409, "Cầu thủ đã nằm trong hồ sơ dự giải của đội khác.", "DUPLICATE_TOURNAMENT_PLAYER");
  await client.query(
    `INSERT INTO rosters (team_id,tournament_id,player_id,lineup_role,is_goalkeeper,competition_role,
       jersey_number_snapshot,position_snapshot,player_name_snapshot,student_id_snapshot,review_status,is_verified,verified_at,reviewed_by,reviewed_at)
     SELECT $1,$2,id,$4,$5,$6,$7,$8,full_name,student_id,'APPROVED',TRUE,NOW(),$9,NOW() FROM players WHERE id=$3
     ON CONFLICT (team_id,tournament_id,player_id) DO UPDATE SET
       lineup_role=EXCLUDED.lineup_role,is_goalkeeper=EXCLUDED.is_goalkeeper,competition_role=EXCLUDED.competition_role,
       jersey_number_snapshot=EXCLUDED.jersey_number_snapshot,position_snapshot=EXCLUDED.position_snapshot,
       player_name_snapshot=EXCLUDED.player_name_snapshot,student_id_snapshot=EXCLUDED.student_id_snapshot,
       review_status='APPROVED',is_verified=TRUE,verified_at=NOW(),review_note=NULL,reviewed_by=$9,reviewed_at=NOW()`,
    [scope.team_id,scope.tournament_id,playerId,player.lineupRole,player.isGoalkeeper,
      player.competitionRole,jersey,player.position ?? null,actorId],
  );
  return { ...player, playerId, jerseyNumber: jersey, playerName: player.playerName ?? player.fullName, studentId };
}

async function applyApprovedAmendment(client: PoolClient, request: {
  team_id: string; tournament_id: string; proposed_roster: Array<Record<string, unknown>>;
}, actorId: string) {
  const roster = [];
  for (const player of request.proposed_roster) {
    roster.push(await upsertApprovedRosterPlayer(client, request, player, actorId));
  }
  await client.query(
    "DELETE FROM rosters WHERE team_id=$1 AND tournament_id=$2 AND NOT (player_id=ANY($3::uuid[]))",
    [request.team_id, request.tournament_id, roster.map(player => player.playerId)],
  );
  return roster;
}

async function removeLegacyAmendmentRows(client: PoolClient, row: {
  registration_id: string; registration_status: string; registration_version: number; base_version: number;
  team_id: string; tournament_id: string; current_roster: unknown;
  previous_roster: Array<Record<string, unknown>>; proposed_roster: Array<Record<string, unknown>>;
}) {
  if (row.registration_status !== "APPROVED" || Number(row.registration_version) !== Number(row.base_version) + 1
    || !Array.isArray(row.current_roster)) return;
  const ids = (entries: Array<Record<string, unknown>>) => entries.map(entry => String(entry.playerId ?? entry.player_id ?? "")).filter(Boolean);
  const proposed = new Set(ids(row.proposed_roster));
  const current = new Set(ids(row.current_roster));
  if (!proposed.size || current.size !== proposed.size || [...current].some(id => !proposed.has(id))) return;
  const removedIds = ids(row.previous_roster).filter(id => !proposed.has(id));
  if (!removedIds.length) return;
  // Old approvals saved the snapshot but did not remove these rows. Match
  // the current persisted version before changing the roster projection.
  await client.query(
    `DELETE FROM rosters WHERE team_id=$1 AND tournament_id=$2 AND player_id=ANY($3::uuid[])
     AND EXISTS (
       SELECT 1 FROM team_registration_versions WHERE registration_id=$4 AND version=$5
         AND action='APPROVED_ROSTER_AMENDED' AND roster_snapshot=$6::jsonb
     )`,
    [row.team_id, row.tournament_id, removedIds, row.registration_id, row.registration_version, JSON.stringify(row.current_roster)],
  );
}

export async function finalizeRegistrationChangeRequest(input: {
  id: string; actorId: string; decision: "APPROVED" | "REJECTED"; note: string; approveBefore?: string | null;
}) {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(`SELECT cr.*,tr.version AS registration_version,tr.status AS registration_status,
      tr.team_id,tr.tournament_id,tr.submitted_roster AS current_roster FROM team_registration_change_requests cr
      JOIN team_registrations tr ON tr.id=cr.registration_id WHERE cr.id=$1 FOR UPDATE OF cr,tr`,[input.id]);
    if (!result.rowCount) throw new AppError(404,"Không tìm thấy yêu cầu thay đổi","CHANGE_REQUEST_NOT_FOUND");
    const r=result.rows[0];
    if (r.status === input.decision) {
      if (r.status === "APPROVED" && r.request_kind === "APPROVED_AMENDMENT") await removeLegacyAmendmentRows(client, r);
      await client.query("COMMIT");
      return map(r);
    }
    if (r.status !== "PROCESSING" || r.desired_decision !== input.decision) throw new AppError(409,"Quyết định chưa được khởi tạo hoặc đã đổi","CHANGE_REQUEST_DECISION_CONFLICT");
    if (input.decision === "APPROVED") {
      if (r.registration_status !== "APPROVED" || Number(r.registration_version)!==Number(r.base_version)) throw new AppError(409,"Phiên bản hồ sơ đã thay đổi","CHANGE_REQUEST_VERSION_CONFLICT");
      const nextVersion=Number(r.registration_version)+1;
      const action=r.request_kind === "LOCKED_PLAYER_ADDITION" ? "LOCKED_ROSTER_PLAYER_ADDED" : "APPROVED_ROSTER_AMENDED";
      const roster = r.request_kind === "LOCKED_PLAYER_ADDITION"
        ? await insertApprovedLockedRosterPlayer(client, r, input.actorId)
        : await applyApprovedAmendment(client, r, input.actorId);
      const saved = await client.query(
        `UPDATE team_registrations SET submitted_roster=$2::jsonb,version=$3
         WHERE id=$1 AND ($4::timestamptz IS NULL OR clock_timestamp() < $4::timestamptz)`,
        [r.registration_id,JSON.stringify(roster),nextVersion,input.approveBefore ?? null],
      );
      if (!saved.rowCount) throw new AppError(409, "Đã đến giờ bắt đầu vòng cuối vòng bảng.", "LOCKED_ROSTER_ADDITION_NOT_ALLOWED");
      await client.query(`INSERT INTO team_registration_versions(registration_id,version,action,roster_snapshot,note,actor_id) VALUES($1,$2,$3,$4::jsonb,$5,$6)`,[r.registration_id,nextVersion,action,JSON.stringify(roster),`${r.reason}\n${input.note.trim()}`,input.actorId]);
    }
    const done = await client.query(
      `UPDATE team_registration_change_requests SET status=$2::varchar,decided_by=$3,decision_note=$4,decided_at=NOW(),
       effective_at=CASE WHEN $2::varchar='APPROVED' THEN NOW() ELSE NULL END WHERE id=$1 RETURNING *`,
      [input.id,input.decision,input.actorId,input.note.trim()],
    );
    await client.query(`INSERT INTO team_registration_change_request_events(request_id,event_type,actor_id,note) VALUES($1,$2,$3,$4)`,[input.id,input.decision==="APPROVED"?"APPROVED":"REJECTED",input.actorId,input.note.trim()]);
    const recipient = await client.query<{ captain_id: string }>("SELECT captain_id FROM teams WHERE id=$1", [r.team_id]);
    await enqueueOrganizationNotification(client, {
      userId: recipient.rows[0]?.captain_id ?? r.requested_by,
      type: "TOURNAMENT_REGISTRATION",
      title: input.decision === "APPROVED" ? "BTC đã chấp thuận cập nhật danh sách" : "BTC đã từ chối cập nhật danh sách",
      body: input.note.trim(),
      data: { registrationId: r.registration_id, tournamentId: r.tournament_id, changeRequestId: input.id, decision: input.decision },
      idempotencyKey: `registration-change:${input.id}:${input.decision}`,
    });
    await client.query("COMMIT"); return map(done.rows[0]);
  } catch(e) { await client.query("ROLLBACK"); throw e; } finally { client.release(); }
}
