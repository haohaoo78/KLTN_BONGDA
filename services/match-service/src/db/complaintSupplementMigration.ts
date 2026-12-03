import { Pool } from "pg";

export const complaintSupplementSql = `
  ALTER TABLE complaints ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE complaints ADD CONSTRAINT complaints_version_positive CHECK(version>0);
  ALTER TABLE complaints DROP CONSTRAINT complaints_status_check;
  ALTER TABLE complaints ADD CONSTRAINT complaints_status_check CHECK(status IN
    ('PENDING','UNDER_REVIEW','NEEDS_SUPPLEMENT','APPROVED','REJECTED','CLOSED'));
`;

export async function applyComplaintSupplementMigration(url:string) {
  const pool=new Pool({connectionString:url}),client=await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtext(current_database())::bigint)');
    if(!(await client.query('SELECT 1 FROM sfl_schema_migrations WHERE version=2003')).rowCount){
      await client.query(complaintSupplementSql);
      await client.query("INSERT INTO sfl_schema_migrations(version,name) VALUES(2003,'versioned-complaint-supplement-request-and-response')");
    }
    await client.query('COMMIT');
  } catch(error){await client.query('ROLLBACK');throw error;}
  finally{client.release();await pool.end();}
}
