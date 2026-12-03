import { Pool } from "pg";

export const disciplineIncidentSourceSql=`
 ALTER TABLE disciplinary_decisions ADD COLUMN administrative_case_id UUID,
  ADD COLUMN tournament_id UUID,ADD COLUMN match_id UUID,ADD COLUMN team_id UUID;
 ALTER TABLE disciplinary_decisions ADD CONSTRAINT disciplinary_decision_single_source
  CHECK(NOT(complaint_id IS NOT NULL AND administrative_case_id IS NOT NULL));
 CREATE UNIQUE INDEX disciplinary_decision_incident_target ON disciplinary_decisions
  (administrative_case_id,(COALESCE(player_id,'00000000-0000-0000-0000-000000000000'::uuid)))
  WHERE administrative_case_id IS NOT NULL;
`;
export async function applyDisciplineIncidentSourceMigration(url:string){
 const pool=new Pool({connectionString:url}),client=await pool.connect();
 try{await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(hashtext(current_database())::bigint)');
  if(!(await client.query('SELECT 1 FROM sfl_schema_migrations WHERE version=2004')).rowCount){await client.query(disciplineIncidentSourceSql);await client.query("INSERT INTO sfl_schema_migrations(version,name) VALUES(2004,'disciplinary-decisions-from-official-incident-cases')");}
  await client.query('COMMIT');
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();await pool.end();}
}
