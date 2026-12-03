const fs=require('node:fs'),assert=require('node:assert/strict');const {createContext}=require('../scripts/system-test-data/runtime.cjs');
(async()=>{const c=await createContext(process.cwd(),{runId:'20261203035233710',resume:true});try{
 fs.mkdirSync('output/achievements',{recursive:true});const out={at:new Date().toISOString(),accounts:[],checks:[]};
 const request=async path=>{const r=await fetch('http://localhost:8080/api'+path);const body=await r.json();assert(r.ok,`${path}: HTTP ${r.status} ${body.error?.message??''}`);return body};
 const tournaments=(await c.sql('sfl_tournament',"SELECT id,name,status,competition_format FROM tournaments ORDER BY name")).rows;out.tournaments=tournaments;
 const tournamentId='b59b7df2-188c-45f0-8c6b-daa0c80d0889';
 const rows=(await c.sql('sfl_match',`SELECT l.player_id,l.team_id,l.match_id,l.is_starting,l.confirmed_at,c.actual_started_at,f.status AS field_status,
  EXISTS(SELECT 1 FROM match_events e WHERE e.match_id=l.match_id AND e.team_id=l.team_id AND e.player_id=l.player_id AND e.event_type IN ('SUBSTITUTION_IN','REPLACEMENT_IN') AND e.voided_at IS NULL AND e.visibility='PUBLIC') AS entered
  FROM lineups l JOIN matches m ON m.id=l.match_id JOIN match_results r ON r.match_id=m.id LEFT JOIN match_clock_states c ON c.match_id=m.id
  LEFT JOIN match_player_field_checks f ON f.match_id=l.match_id AND f.team_id=l.team_id AND f.player_id=l.player_id
  WHERE m.tournament_id=$1 AND m.status IN ('VERIFIED','LOCKED') AND r.status='APPROVED'`,[tournamentId])).rows;
 const choices=[rows.find(r=>r.is_starting),rows.find(r=>!r.is_starting&&r.entered),rows.find(r=>!r.is_starting&&!r.entered)].filter(Boolean);
 out.scenariosAvailable={starter:!!choices[0],usedSubstitute:rows.some(r=>!r.is_starting&&r.entered),unusedSubstitute:rows.some(r=>!r.is_starting&&!r.entered)};
 out.profiles=[];
 for(const row of [...new Map(choices.map(r=>[r.player_id,r])).values()]){
  const data=await request(`/public/players/${row.player_id}/achievements?tournamentId=${tournamentId}`);
  const related=rows.filter(r=>r.player_id===row.player_id&&r.actual_started_at&&r.confirmed_at&&!['ABSENT','INELIGIBLE','MISMATCH'].includes(r.field_status));
  assert.equal(data.totals.starts,related.filter(r=>r.is_starting).length);assert.equal(data.totals.substituteAppearances,related.filter(r=>!r.is_starting&&r.entered).length);assert.equal(data.totals.appearances,related.filter(r=>r.is_starting||r.entered).length);
  for(const key of ['userId','user_id','studentId','student_id','birthDate','contactEmail','contact_email','evidenceUrl','phone'])assert(!Object.hasOwn(data.profile,key));
  assert.equal(data.totals.assists,null);out.profiles.push({id:row.player_id,name:data.profile.fullName,teamId:row.team_id,totals:data.totals});
 }
 const teamId=choices[0].team_id,team=await request(`/public/teams/${teamId}/achievements?tournamentId=${tournamentId}`);
 const expected=(await c.sql('sfl_match',`SELECT count(*)::int AS n FROM matches m JOIN match_results r ON r.match_id=m.id WHERE m.tournament_id=$1 AND (m.home_team_id=$2 OR m.away_team_id=$2) AND m.status IN ('VERIFIED','LOCKED') AND r.status='APPROVED'`,[tournamentId,teamId])).rows[0].n;
 assert.equal(team.totals.played,expected);assert.deepEqual(team.medals,{champion:0,runnerUp:0,thirdPlace:0});out.team={id:teamId,name:team.profile.name,totals:team.totals,medals:team.medals};
 const stats=await request(`/tournaments/${tournamentId}/statistics`);assert.equal(stats.statistics.officialMatchCount,7);assert(stats.statistics.teams.length);assert.equal(stats.statistics.awards.length,0);out.checks.push('Official tournament statistics: 7 approved matches; no inferred personal awards');
 const cards=(await c.sql('sfl_match',`SELECT e.player_id,e.team_id,
  count(*) FILTER(WHERE e.event_type IN ('YELLOW_CARD','SECOND_YELLOW_CARD'))::int AS yellow,
  count(*) FILTER(WHERE e.event_type='SECOND_YELLOW_CARD')::int AS second,
  count(*) FILTER(WHERE e.event_type='RED_CARD')::int AS red
  FROM match_events e JOIN matches m ON m.id=e.match_id JOIN match_results r ON r.match_id=m.id
  WHERE m.tournament_id=$1 AND m.status IN ('VERIFIED','LOCKED') AND r.status='APPROVED' AND e.voided_at IS NULL AND e.visibility='PUBLIC'
  AND e.event_type IN ('YELLOW_CARD','SECOND_YELLOW_CARD','RED_CARD') GROUP BY e.player_id,e.team_id`,[tournamentId])).rows;
 for(const row of cards){const p=stats.statistics.players.find(p=>p.playerId===row.player_id&&p.teamId===row.team_id);assert(p);assert.equal(p.yellowCards,row.yellow);assert.equal(p.secondYellowCards,row.second);assert.equal(p.directRedCards,row.red)}
 out.cardRowsVerified=cards.length;out.checks.push('Player card counters match active public card events of approved matches');
 const emptyStats=await request('/tournaments/4c7ce669-959b-469e-884f-7cc395cf2f90/statistics');assert.equal(emptyStats.statistics.officialMatchCount,0);assert.equal(emptyStats.statistics.players.length,0);out.checks.push('TEST 03: no official results -> no fabricated player statistics');
 for(const key of ['t01.player08','t01.captain','btc','referee04']){const account=c.manifest.accounts.find(a=>a.key===key);if(!account)continue;out.accounts.push({key,email:account.email});const response=await c.api(key,'GET',`/public/teams/${teamId}/achievements?tournamentId=${tournamentId}`);assert.deepEqual(response.totals,team.totals);}
 const self=await c.api('t01.player08','GET','/players/my-sport-profile');assert(self.playerId);out.self=self.playerId;
 const noSession=await fetch('http://localhost:8080/api/players/my-sport-profile');assert.equal(noSession.status,401);await noSession.body?.cancel();
 const bad=await fetch('http://localhost:8080/api/public/players/not-a-uuid/achievements');assert.equal(bad.status,400);await bad.body?.cancel();
 const internal=await fetch('http://localhost:8080/api/internal/players/'+self.playerId+'/career');assert.equal(internal.status,404);await internal.body?.cancel();
 out.checks.push('Public API works for guest and 4 real actors; totals match','Own-profile requires authentication; internal identity source blocked; malformed IDs rejected');
 fs.writeFileSync('output/achievements/api.json',JSON.stringify(out,null,2));console.log(JSON.stringify(out));
}finally{await c.closePools()}})().catch(e=>{console.error(e.message);process.exitCode=1});
