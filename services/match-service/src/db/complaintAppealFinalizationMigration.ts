import { Pool } from "pg";
export const complaintAppealFinalizationSql=`
 ALTER TABLE complaint_appeals ADD COLUMN final_decision JSONB;
 ALTER TABLE disciplinary_decisions ADD COLUMN supersedes_suspension_id UUID REFERENCES suspensions(id);
 CREATE UNIQUE INDEX disciplinary_decision_sanction_successor ON disciplinary_decisions(supersedes_suspension_id)
  WHERE supersedes_suspension_id IS NOT NULL;
 CREATE FUNCTION protect_appeal_decision_basis() RETURNS trigger AS $$ BEGIN
  IF OLD.original_decision IS NOT NULL AND NEW.original_decision IS DISTINCT FROM OLD.original_decision THEN
   RAISE EXCEPTION 'Initial appeal decision is immutable';
  END IF;
  IF OLD.final_decision IS NOT NULL AND NEW.final_decision IS DISTINCT FROM OLD.final_decision THEN
   RAISE EXCEPTION 'Final appeal decision is immutable';
  END IF;
  RETURN NEW;
 END; $$ LANGUAGE plpgsql;
 CREATE TRIGGER protect_appeal_decision_basis BEFORE UPDATE ON complaint_appeals FOR EACH ROW EXECUTE FUNCTION protect_appeal_decision_basis();
 CREATE TRIGGER protect_appeal_history BEFORE DELETE ON complaint_appeals FOR EACH ROW EXECUTE FUNCTION protect_complaint_review_history();
`;
export async function applyComplaintAppealFinalizationMigration(url:string){
 const pool=new Pool({connectionString:url}),client=await pool.connect();
 try{await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(hashtext(current_database())::bigint)');
  if(!(await client.query('SELECT 1 FROM sfl_schema_migrations WHERE version=2005')).rowCount){await client.query(complaintAppealFinalizationSql);await client.query("INSERT INTO sfl_schema_migrations(version,name) VALUES(2005,'immutable-final-appeal-decisions-and-sanction-successors')");}
  await client.query('COMMIT');
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();await pool.end();}
}
