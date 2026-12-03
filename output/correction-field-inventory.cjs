const {dbRead}=require('./preparation-audit.cjs');
(async()=>{console.log(JSON.stringify(await dbRead('sfl_admin_followup_match_20261202_03',`SELECT l.id,l.player_id,l.team_id,l.is_starting,l.position,l.jersey_number,f.status,
 (SELECT count(*) FROM match_events e WHERE e.match_id=l.match_id AND e.player_id=l.player_id AND e.voided_at IS NULL) events
 FROM lineups l LEFT JOIN match_player_field_checks f ON f.match_id=l.match_id AND f.player_id=l.player_id WHERE l.match_id=$1 ORDER BY team_id,is_starting DESC,jersey_number`,['048260a7-a6ef-4342-9618-401d462241f1']),null,2));})().catch(e=>{console.error(e.message);process.exitCode=1;});
