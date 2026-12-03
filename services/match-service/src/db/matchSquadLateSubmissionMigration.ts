import { Pool } from "pg";

export const matchSquadLateSubmissionSql = `
 CREATE TABLE IF NOT EXISTS match_squad_late_submission_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id),
  team_id UUID NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('OPEN','COMPLETED','EXPIRED')),
  requested_by UUID NOT NULL,
  reason TEXT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deadline_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ,
  completed_revision INTEGER,
  UNIQUE(match_id,team_id)
 );
 CREATE INDEX IF NOT EXISTS match_squad_late_submission_match
  ON match_squad_late_submission_requests(match_id,status,deadline_at);
 CREATE UNIQUE INDEX IF NOT EXISTS match_admin_single_lineup_no_show
  ON match_administrative_cases(match_id,kind) WHERE kind='LINEUP_NOT_SUBMITTED';
`;

export async function applyMatchSquadLateSubmissionMigration(databaseUrl: string): Promise<void> {
 const pool = new Pool({ connectionString: databaseUrl }), client = await pool.connect();
 try {
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(hashtext(current_database())::bigint)");
  if (!(await client.query("SELECT 1 FROM sfl_schema_migrations WHERE version=35")).rowCount) {
   await client.query(matchSquadLateSubmissionSql);
   await client.query("INSERT INTO sfl_schema_migrations(version,name) VALUES(35,'one-time-late-lineup-submission-and-no-show-case')");
  }
  await client.query("COMMIT");
 } catch (error) {
  await client.query("ROLLBACK");
  throw error;
 } finally {
  client.release();
  await pool.end();
 }
}
