import { Pool } from 'pg';
export const matchCorrectionDeliverySql=`
 CREATE TABLE match_correction_workflow_outbox(
  id BIGSERIAL PRIMARY KEY,record_id UUID NOT NULL REFERENCES match_result_correction_requests(id),deduplication_key TEXT NOT NULL UNIQUE,
  payload JSONB NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),completed_at TIMESTAMPTZ,error_code TEXT
 );
 CREATE INDEX ON match_correction_workflow_outbox(available_at) WHERE completed_at IS NULL;
`;
export async function applyMatchCorrectionDeliveryMigration(url:string){
 const pool=new Pool({connectionString:url}),c=await pool.connect();
 try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(hashtext(current_database())::bigint)');
  if(!(await c.query('SELECT 1 FROM sfl_schema_migrations WHERE version=2008')).rowCount){await c.query(matchCorrectionDeliverySql);await c.query("INSERT INTO sfl_schema_migrations(version,name) VALUES(2008,'durable-professional-correction-notifications')");}
  await c.query('COMMIT');
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();await pool.end();}
}
