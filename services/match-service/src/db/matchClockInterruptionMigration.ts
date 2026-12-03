import {Pool} from "pg";
export const matchClockInterruptionSql=`
 ALTER TABLE match_clock_states ADD COLUMN added_time_declared_at TIMESTAMPTZ;
 UPDATE match_clock_states c SET added_time_declared_at=COALESCE(
  (SELECT (h.after_snapshot->>'updated_at')::timestamptz FROM match_clock_action_history h WHERE h.match_id=c.match_id AND h.action='DECLARE_ADDED_TIME' AND h.after_snapshot->>'phase'=c.phase ORDER BY h.version DESC LIMIT 1),
  CASE WHEN c.added_time_seconds>0 THEN c.updated_at END);
 CREATE TABLE match_clock_interruptions(
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),match_id UUID NOT NULL REFERENCES matches(id),
  phase VARCHAR(40) NOT NULL CHECK(phase IN ('FIRST_HALF','SECOND_HALF','EXTRA_TIME_FIRST_HALF','EXTRA_TIME_SECOND_HALF')),
  reason_code VARCHAR(40) NOT NULL,reason TEXT NOT NULL,note TEXT,counts_towards_added_time BOOLEAN NOT NULL,
  started_at TIMESTAMPTZ NOT NULL,ended_at TIMESTAMPTZ,real_started_at TIMESTAMPTZ NOT NULL,real_ended_at TIMESTAMPTZ,
  duration_milliseconds BIGINT NOT NULL DEFAULT 0 CHECK(duration_milliseconds>=0),started_by UUID NOT NULL,ended_by UUID,
  CHECK((ended_at IS NULL)=(real_ended_at IS NULL))
 );
 CREATE UNIQUE INDEX match_clock_one_open_interruption ON match_clock_interruptions(match_id) WHERE ended_at IS NULL;
 CREATE INDEX ON match_clock_interruptions(match_id,phase,real_started_at);
 CREATE TABLE match_clock_periods(
  match_id UUID NOT NULL REFERENCES matches(id),phase VARCHAR(40) NOT NULL CHECK(phase IN ('FIRST_HALF','SECOND_HALF','EXTRA_TIME_FIRST_HALF','EXTRA_TIME_SECOND_HALF')),
  started_at TIMESTAMPTZ NOT NULL,ended_at TIMESTAMPTZ,real_started_at TIMESTAMPTZ,real_ended_at TIMESTAMPTZ,
  elapsed_milliseconds BIGINT NOT NULL DEFAULT 0 CHECK(elapsed_milliseconds>=0),added_time_seconds INTEGER,
  PRIMARY KEY(match_id,phase)
 );
`;
export async function applyMatchClockInterruptionMigration(url:string){
 const p=new Pool({connectionString:url}),c=await p.connect();
 try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(hashtext(current_database())::bigint)');
  if(!(await c.query('SELECT 1 FROM sfl_schema_migrations WHERE version=2009')).rowCount){await c.query(matchClockInterruptionSql);await c.query("INSERT INTO sfl_schema_migrations(version,name) VALUES(2009,'actual-interruptions-period-timing-and-added-time-publication')");}await c.query('COMMIT');
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();await p.end();}
}
