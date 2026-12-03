import { Pool } from "pg";

export async function applyMatchQd11EvidenceMigration(databaseUrl:string):Promise<void>{
 const pool=new Pool({connectionString:databaseUrl}),client=await pool.connect();
 try{await client.query("BEGIN");await client.query("SELECT pg_advisory_xact_lock(hashtext(current_database())::bigint)");
  if(!(await client.query("SELECT 1 FROM sfl_schema_migrations WHERE version=34")).rowCount){
   await client.query("ALTER TABLE match_preparation_issues ADD COLUMN evidence JSONB");
   await client.query("INSERT INTO sfl_schema_migrations(version,name) VALUES(34,'pre-match-qd11-field-evidence')");
  }
  await client.query("COMMIT");
 }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();await pool.end();}
}
