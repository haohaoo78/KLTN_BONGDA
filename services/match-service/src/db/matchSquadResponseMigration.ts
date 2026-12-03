import { Pool } from "pg";

export async function applyMatchSquadResponseMigration(databaseUrl: string): Promise<void> {
 const pool=new Pool({connectionString:databaseUrl}),client=await pool.connect();
 try {
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(hashtext(current_database())::bigint)");
  if(!(await client.query("SELECT 1 FROM sfl_schema_migrations WHERE version=32")).rowCount){
   await client.query(`ALTER TABLE match_squads ADD COLUMN response_choice TEXT CHECK(response_choice IN ('ADJUSTING','KEEP_SHORT','KEEP_WAIT'));
    ALTER TABLE match_squads ADD COLUMN response_at TIMESTAMPTZ;
    ALTER TABLE match_squads ADD COLUMN locked_at TIMESTAMPTZ;`);
   await client.query("INSERT INTO sfl_schema_migrations(version,name) VALUES(32,'captain-field-check-response-and-lock')");
  }
  await client.query("COMMIT");
 }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();await pool.end();}
}
