import { Pool } from "pg";
export const matchCaseSupplementSql=`
 CREATE TABLE match_case_supplements(
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),case_id UUID NOT NULL REFERENCES match_administrative_cases(id),
  request_decision_id UUID NOT NULL UNIQUE REFERENCES match_administrative_decisions(id),request_version INTEGER NOT NULL,
  actor_id UUID NOT NULL,description TEXT NOT NULL,evidence TEXT,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
 );
 CREATE TRIGGER protect_match_case_supplements BEFORE UPDATE OR DELETE ON match_case_supplements
  FOR EACH ROW EXECUTE FUNCTION protect_match_administrative_history();
 CREATE TABLE match_case_workflow_outbox(
  id BIGSERIAL PRIMARY KEY,case_id UUID NOT NULL REFERENCES match_administrative_cases(id),deduplication_key TEXT NOT NULL UNIQUE,
  payload JSONB NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),completed_at TIMESTAMPTZ,error_code TEXT
 );
 CREATE INDEX ON match_case_workflow_outbox(available_at) WHERE completed_at IS NULL;
`;
export async function applyMatchCaseSupplementMigration(url:string){
 const pool=new Pool({connectionString:url}),client=await pool.connect();
 try{await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(hashtext(current_database())::bigint)');
  if(!(await client.query('SELECT 1 FROM sfl_schema_migrations WHERE version=2006')).rowCount){await client.query(matchCaseSupplementSql);await client.query("INSERT INTO sfl_schema_migrations(version,name) VALUES(2006,'audited-incident-supplements-and-durable-case-notifications')");}
  await client.query('COMMIT');
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();await pool.end();}
}
