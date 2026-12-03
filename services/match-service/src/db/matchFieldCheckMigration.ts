import { Pool } from "pg";

export async function applyMatchFieldCheckMigration(databaseUrl: string): Promise<void> {
 const pool = new Pool({ connectionString: databaseUrl });
 const client = await pool.connect();
 try {
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(hashtext(current_database())::bigint)");
  if (!(await client.query("SELECT 1 FROM sfl_schema_migrations WHERE version=33")).rowCount) {
   await client.query(`
    CREATE TABLE match_player_field_checks (
     match_id UUID NOT NULL REFERENCES matches(id), team_id UUID NOT NULL, player_id UUID NOT NULL,
     status TEXT NOT NULL CHECK(status IN ('PRESENT_VALID','ABSENT','MISMATCH','INELIGIBLE')),
     reason TEXT, checked_by UUID NOT NULL, checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
     PRIMARY KEY(match_id,team_id,player_id)
    );
    CREATE TABLE match_team_field_confirmations (
     match_id UUID NOT NULL REFERENCES matches(id), team_id UUID NOT NULL,
     squad_revision INTEGER NOT NULL, confirmed_by UUID NOT NULL, confirmed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
     PRIMARY KEY(match_id,team_id)
    );
   `);
   await client.query("INSERT INTO sfl_schema_migrations(version,name) VALUES(33,'per-player-field-check-and-team-confirmation')");
  }
  await client.query("COMMIT");
 } catch (error) { await client.query("ROLLBACK"); throw error; }
 finally { client.release(); await pool.end(); }
}
