import type { PoolClient } from "pg";
import { getPool } from "../lib/db";
import { config } from "../../config";
import { getPool as matchPool } from "../../lib/db";
import { publishMatchUpdate } from "../../realtime/matchRealtime";
import { revalidateDisciplineSquads } from "../../services/squadDisciplineRevalidation";
import { applyIncidentDisciplineDecision,type IncidentDecisionSource } from "./incidentDecisionApplication";

type WorkflowMessage = {
  tournamentId: string; matchId: string; teamId: string; playerId?: string;
  submittedBy?: string; recordId: string; category: string; title: string;
  revalidate?: boolean; revalidated?: boolean; realtimePublished?: boolean;
  sourceCase?:IncidentDecisionSource; sourceRecorded?:boolean;
};

export async function enqueueDisciplineWorkflow(client: Pick<PoolClient, "query">, key: string, payload: WorkflowMessage) {
  await client.query(`INSERT INTO discipline_workflow_outbox(deduplication_key,tournament_id,match_id,payload)
    VALUES($1,$2,$3,$4::jsonb) ON CONFLICT(deduplication_key) DO NOTHING`,
  [key, payload.tournamentId, payload.matchId, JSON.stringify(payload)]);
}

async function internal(url: URL) {
  const response = await fetch(url, { headers: { "x-gateway-internal-key": config.internalApiKey }, signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error("RECIPIENT_LOOKUP_FAILED");
  return response.json() as Promise<Record<string, any>>;
}

let processing = false;
export async function processDisciplineWorkflowDelivery(limit = 20) {
  if (processing) return 0;
  processing = true;
  let delivered = 0;
  try {
    for (let index = 0; index < limit; index++) {
      const client = await getPool().connect();
      try {
        await client.query("BEGIN");
        const job = (await client.query(`SELECT * FROM discipline_workflow_outbox
          WHERE completed_at IS NULL AND available_at<=NOW() ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 1`)).rows[0];
        if (!job) { await client.query("COMMIT"); break; }
        const payload = job.payload as WorkflowMessage;
        try {
          if(payload.sourceCase&&!payload.sourceRecorded){
            await applyIncidentDisciplineDecision(payload.matchId,payload.recordId,payload.sourceCase);
            await client.query("UPDATE discipline_workflow_outbox SET payload=jsonb_set(payload,'{sourceRecorded}','true'::jsonb) WHERE id=$1",[job.id]);
          }
          if (payload.revalidate && !payload.revalidated) {
            await revalidateDisciplineSquads(payload.tournamentId, true);
            await client.query("UPDATE discipline_workflow_outbox SET payload=jsonb_set(payload,'{revalidated}','true'::jsonb) WHERE id=$1",[job.id]);
          }
          if(!payload.realtimePublished){
            const match = await matchPool().connect();
            try { await match.query("BEGIN"); await publishMatchUpdate(match, payload.matchId, "match.discipline.changed"); await match.query("COMMIT"); }
            catch (error) { await match.query("ROLLBACK"); throw error; }
            finally { match.release(); }
            await client.query("UPDATE discipline_workflow_outbox SET payload=jsonb_set(payload,'{realtimePublished}','true'::jsonb) WHERE id=$1",[job.id]);
          }
          const recipients = new Set<string>();
          if (payload.submittedBy) recipients.add(payload.submittedBy);
          const captain = await internal(new URL(`/internal/teams/${encodeURIComponent(payload.teamId)}/captain-notification-recipient`, config.organizationServiceUrl));
          if (captain.userId) recipients.add(captain.userId);
          // Governance is read through the owning service, never its database.
          const governance = await internal(new URL(`/internal/tournaments/${encodeURIComponent(payload.tournamentId)}/operation-governance`, config.tournamentServiceUrl));
          if(!governance.governance?.organizerUserIds?.length)throw new Error("ORGANIZER_RECIPIENTS_UNAVAILABLE");
          for (const id of governance.governance.organizerUserIds) recipients.add(id);
          if (payload.playerId) {
            const owner = await internal(new URL(`/internal/players/${encodeURIComponent(payload.playerId)}/ownership`, config.organizationServiceUrl));
            if (owner.userId) recipients.add(owner.userId);
          }
          for (const userId of recipients) {
            const response = await fetch(new URL("/internal/notifications", config.notificationServiceUrl), {
              method: "POST", headers: { "content-type": "application/json", "x-internal-api-key": config.internalApiKey },
              signal: AbortSignal.timeout(5000), body: JSON.stringify({ userId, type: "SYSTEM", title: payload.title,
                body: "Hồ sơ đã được cập nhật. Mở giải đấu hoặc trận đấu để xem nội dung theo quyền truy cập.",
                data: { category: payload.category, tournamentId: payload.tournamentId, matchId: payload.matchId, recordId: payload.recordId },
                idempotencyKey: `discipline-workflow:${job.id}:${userId}` }),
            });
            if (!response.ok) throw new Error("NOTIFICATION_DELIVERY_FAILED");
          }
          await client.query("UPDATE discipline_workflow_outbox SET completed_at=NOW(),attempts=attempts+1,error_code=NULL WHERE id=$1", [job.id]);
          delivered++;
        } catch {
          await client.query("UPDATE discipline_workflow_outbox SET attempts=attempts+1,error_code='DELIVERY_RETRY_REQUIRED',available_at=NOW()+INTERVAL '30 seconds' WHERE id=$1", [job.id]);
        }
        await client.query("COMMIT");
      } catch (error) { await client.query("ROLLBACK"); throw error; }
      finally { client.release(); }
    }
    return delivered;
  } finally { processing = false; }
}
