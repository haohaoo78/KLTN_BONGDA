import { Pool } from 'pg';
export const matchCorrectionProposalSql=`
 CREATE FUNCTION protect_match_correction_proposal() RETURNS trigger AS $$ BEGIN
  IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Correction history is append-only'; END IF;
  IF OLD.status<>'PENDING' AND NEW IS DISTINCT FROM OLD THEN RAISE EXCEPTION 'Final correction decision is immutable'; END IF;
  IF NEW.match_id IS DISTINCT FROM OLD.match_id OR NEW.tournament_id IS DISTINCT FROM OLD.tournament_id
   OR NEW.requested_by IS DISTINCT FROM OLD.requested_by OR NEW.original_result IS DISTINCT FROM OLD.original_result
   OR NEW.proposed_result IS DISTINCT FROM OLD.proposed_result OR NEW.reason IS DISTINCT FROM OLD.reason
   OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN RAISE EXCEPTION 'Correction proposal and source are immutable'; END IF;
  RETURN NEW; END; $$ LANGUAGE plpgsql;
 CREATE TRIGGER protect_match_correction_proposal BEFORE UPDATE OR DELETE ON match_result_correction_requests
  FOR EACH ROW EXECUTE FUNCTION protect_match_correction_proposal();
`;
export async function applyMatchCorrectionProposalMigration(url:string){
 const pool=new Pool({connectionString:url}),c=await pool.connect();
 try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(hashtext(current_database())::bigint)');
  if(!(await c.query('SELECT 1 FROM sfl_schema_migrations WHERE version=2007')).rowCount){await c.query(matchCorrectionProposalSql);await c.query("INSERT INTO sfl_schema_migrations(version,name) VALUES(2007,'immutable-professional-correction-proposals')");}
  await c.query('COMMIT');
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();await pool.end();}
}
