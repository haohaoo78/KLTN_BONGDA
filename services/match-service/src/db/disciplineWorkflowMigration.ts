import { Pool } from "pg";

export const disciplineWorkflowSql = `
  CREATE TABLE discipline_workflow_outbox (
    id BIGSERIAL PRIMARY KEY, deduplication_key TEXT NOT NULL UNIQUE,
    tournament_id UUID NOT NULL, match_id UUID NOT NULL, payload JSONB NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0, available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ, error_code TEXT
  );
  CREATE INDEX ON discipline_workflow_outbox(available_at) WHERE completed_at IS NULL;
  CREATE TABLE suspension_review_history (
    id BIGSERIAL PRIMARY KEY, suspension_id UUID NOT NULL REFERENCES suspensions(id),
    actor_id UUID NOT NULL, reason TEXT NOT NULL,
    before_snapshot JSONB NOT NULL, after_snapshot JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TRIGGER protect_suspension_review_history BEFORE UPDATE OR DELETE ON suspension_review_history
    FOR EACH ROW EXECUTE FUNCTION protect_complaint_review_history();
  CREATE TRIGGER protect_disciplinary_decisions BEFORE UPDATE OR DELETE ON disciplinary_decisions
    FOR EACH ROW EXECUTE FUNCTION protect_complaint_review_history();
`;

/** Additive; existing decisions, sanctions and evidence are never rewritten. */
export async function applyDisciplineWorkflowMigration(url: string) {
  const pool = new Pool({ connectionString: url });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext(current_database())::bigint)");
    if (!(await client.query("SELECT 1 FROM sfl_schema_migrations WHERE version=2001")).rowCount) {
      await client.query(disciplineWorkflowSql);
      await client.query("INSERT INTO sfl_schema_migrations(version,name) VALUES(2001,'audited-discipline-workflow-delivery')");
    }
    if (!(await client.query("SELECT 1 FROM sfl_schema_migrations WHERE version=2002")).rowCount) {
      await client.query("ALTER TABLE disciplinary_decisions ADD COLUMN case_snapshot JSONB");
      await client.query("INSERT INTO sfl_schema_migrations(version,name) VALUES(2002,'freeze-disciplinary-decision-case-basis')");
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); await pool.end(); }
}
