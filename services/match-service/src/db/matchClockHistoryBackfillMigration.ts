import {Pool} from "pg";
export const matchClockHistoryBackfillSql=`
 WITH ended_periods AS (
  SELECT e.match_id,e.before_snapshot->>'phase' AS phase,
   (start.after_snapshot->>'phase_started_at')::timestamptz AS started_at,
   (e.after_snapshot->>'updated_at')::timestamptz AS ended_at,
   start.occurred_at AS real_started_at,e.occurred_at AS real_ended_at,
   COALESCE(NULLIF(e.before_snapshot->>'elapsed_milliseconds','')::bigint,NULLIF(e.before_snapshot->>'elapsed_seconds','')::bigint*1000,0)
    + CASE WHEN COALESCE((e.before_snapshot->>'is_running')::boolean,FALSE) AND NULLIF(e.before_snapshot->>'started_at','') IS NOT NULL
       THEN GREATEST(0,FLOOR(EXTRACT(EPOCH FROM ((e.after_snapshot->>'updated_at')::timestamptz-(e.before_snapshot->>'started_at')::timestamptz))*1000))::bigint
       ELSE 0 END AS elapsed_milliseconds,
   NULLIF(e.before_snapshot->>'added_time_seconds','')::integer AS added_time_seconds
  FROM match_clock_action_history e
  CROSS JOIN LATERAL (
   SELECT s.after_snapshot,s.occurred_at FROM match_clock_action_history s
   WHERE s.match_id=e.match_id AND s.version<e.version AND s.action IN ('START_MATCH','START_NEXT_PERIOD','START_EXTRA_TIME')
    AND s.after_snapshot->>'phase'=e.before_snapshot->>'phase'
    AND NULLIF(s.after_snapshot->>'phase_started_at','') IS NOT NULL
   ORDER BY s.version DESC LIMIT 1
  ) start
  WHERE e.action='END_PERIOD' AND e.before_snapshot->>'phase' IN ('FIRST_HALF','SECOND_HALF','EXTRA_TIME_FIRST_HALF','EXTRA_TIME_SECOND_HALF')
    AND NULLIF(e.after_snapshot->>'updated_at','') IS NOT NULL
 )
 INSERT INTO match_clock_periods(match_id,phase,started_at,ended_at,real_started_at,real_ended_at,elapsed_milliseconds,added_time_seconds)
 SELECT match_id,phase,started_at,ended_at,real_started_at,real_ended_at,elapsed_milliseconds,added_time_seconds
 FROM ended_periods WHERE ended_at>=started_at AND elapsed_milliseconds>=0
 ON CONFLICT(match_id,phase) DO NOTHING;
`;
export async function applyMatchClockHistoryBackfillMigration(url:string){
 const p=new Pool({connectionString:url}),c=await p.connect();
 try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(hashtext(current_database())::bigint)');
  if(!(await c.query('SELECT 1 FROM sfl_schema_migrations WHERE version=2010')).rowCount){await c.query(matchClockHistoryBackfillSql);await c.query("INSERT INTO sfl_schema_migrations(version,name) VALUES(2010,'backfill-completed-period-timing-from-clock-history')");}await c.query('COMMIT');
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();await p.end();}
}
