const {dbRead}=require('./preparation-audit.cjs');
(async()=>{const database='sfl_admin_followup_match_20261202_03';console.log(JSON.stringify(await dbRead(database,`SELECT m.id,m.tournament_id,m.status,c.timing_model_version,c.phase,r.home_score,r.away_score,
 (SELECT count(*) FROM match_events e WHERE e.match_id=m.id AND e.voided_at IS NULL) event_count,
 (SELECT json_agg(json_build_object('id',e.id,'type',e.event_type,'phase',e.phase,'player',e.player_id)) FROM match_events e WHERE e.match_id=m.id AND e.voided_at IS NULL) events
 FROM matches m LEFT JOIN match_clock_states c ON c.match_id=m.id JOIN match_results r ON r.match_id=m.id WHERE m.status IN ('VERIFIED','LOCKED') ORDER BY m.id`),null,2));})().catch(e=>{console.error(e.message);process.exitCode=1;});
