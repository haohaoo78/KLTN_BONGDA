const fs=require('node:fs'),path=require('node:path'),{dbRead,dir}=require('./preparation-audit.cjs');
(async()=>{
const data={at:new Date().toISOString()};
data.tournaments=await dbRead('sfl_tournament',`SELECT t.id,t.name,t.status,t.competition_format,t.created_by,r.rules,r.revision FROM tournaments t LEFT JOIN regulation_operation_rules r ON r.tournament_id=t.id AND r.status='PUBLISHED' ORDER BY t.created_at DESC`);
data.matches=await dbRead('sfl_match',`SELECT m.*,d.enabled demo_enabled,d.offset_milliseconds,d.revision demo_revision,(SELECT json_agg(s) FROM match_squads s WHERE s.match_id=m.id) squads,b.supplement_id FROM matches m LEFT JOIN match_demo_times d ON d.match_id=m.id LEFT JOIN match_operation_rule_bindings b ON b.match_id=m.id ORDER BY m.match_date,m.round_number`);
data.schedules=await dbRead('sfl_scheduling',`SELECT s.*,p.revision publication_revision,p.slots,p.voided_at FROM schedules s LEFT JOIN LATERAL(SELECT * FROM schedule_referee_publications p WHERE p.schedule_id=s.id ORDER BY revision DESC LIMIT 1)p ON true`);
data.referees=await dbRead('sfl_scheduling','SELECT * FROM referee_profiles');
data.teams=await dbRead('sfl_team','SELECT id,name,captain_id FROM teams');
data.users=await dbRead('sfl_user',`SELECT u.id,u.email,u.full_name,array_agg(r.role) roles FROM users u LEFT JOIN user_roles r ON r.user_id=u.id GROUP BY u.id`);
data.suspensions=await dbRead('sfl_discipline',`SELECT id,player_id,tournament_id,team_id,type,reason,match_id,matches_suspended,is_active,projection_key,status_reason FROM suspensions`);
fs.writeFileSync(path.join(dir,'inventory.json'),JSON.stringify(data,null,2));
console.log(JSON.stringify(data.tournaments.map(t=>({id:t.id,name:t.name,status:t.status,format:t.competition_format,rules:t.revision,matches:data.matches.filter(m=>m.tournament_id===t.id).length,publishedAssignments:data.schedules.filter(s=>s.tournament_id===t.id&&s.slots?.length&&!s.voided_at).length})),null,2));
})().catch(e=>{console.error(e.message);process.exitCode=1});
