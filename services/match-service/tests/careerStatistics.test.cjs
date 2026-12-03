const {test}=require('node:test'),assert=require('node:assert/strict');
process.env.DATABASE_URL='postgresql://unused@127.0.0.1:1/unit';process.env.SCHEDULING_DATABASE_URL=process.env.DATABASE_URL;process.env.DISCIPLINE_DATABASE_URL=process.env.DATABASE_URL;
const {aggregateOfficialStatistics}=require('../dist/services/officialStatisticsService');
const {recordedPlayingMinutes}=require('../dist/services/officialPlayerPerformance');
const {officialPodium,sumStats}=require('../dist/services/careerStatisticsService');
const match={id:'m',tournament_id:'t',status:'VERIFIED',result_status:'APPROVED',home_team_id:'a',away_team_id:'b',home_score:0,away_score:0,actual_started_at:'2026-01-01'};
const lineup=(id,starting,more={})=>({match_id:'m',team_id:'a',player_id:id,is_starting:starting,confirmed_at:'2026-01-01',...more});
const event=(id,type,player,more={})=>({id,match_id:'m',team_id:'a',player_id:player,event_type:type,visibility:'PUBLIC',...more});
const periods=[{match_id:'m',phase:'FIRST_HALF',ended_at:'2026-01-01',elapsed_milliseconds:25*60000},{match_id:'m',phase:'SECOND_HALF',ended_at:'2026-01-01',elapsed_milliseconds:25*60000}];
test('unused substitutes are selected but never counted as played; a recorded entrant is counted once',()=>{
 const stats=aggregateOfficialStatistics([match],[event('in','SUBSTITUTION_IN','used',{phase:'SECOND_HALF',period_elapsed_seconds:15*60})],[lineup('starter',true),lineup('used',false),lineup('unused',false)],periods);
 const get=id=>stats.players.find(p=>p.playerId===id);assert.equal(get('starter').starts,1);assert.equal(get('starter').appearances,1);assert.equal(get('starter').minutesPlayed,50);
 assert.equal(get('used').appearances,1);assert.equal(get('used').substituteAppearances,1);assert.equal(get('used').starts,0);assert.equal(get('used').minutesPlayed,10);
 assert.equal(get('unused').appearances,0);assert.equal(stats.playerMatches.find(p=>p.playerId==='unused').participation,'UNUSED_SUBSTITUTE');
});
test('unconfirmed, absent and ineligible starters do not become appearances',()=>{
 const s=aggregateOfficialStatistics([match],[],[lineup('u',true,{confirmed_at:null}),lineup('a',true,{field_status:'ABSENT'}),lineup('i',true,{field_status:'INELIGIBLE'})],periods);
 assert(s.players.every(p=>p.appearances===0));assert(s.appearanceUnknownMatchIds.includes('m'));
});
test('only approved and verified results contribute, and repeated reads are deterministic',()=>{
 const args=[[match,{...match,id:'pending',result_status:'PENDING'},{...match,id:'finished',status:'FINISHED'}],[],[lineup('p',true)],periods];
 const first=aggregateOfficialStatistics(...args);assert.equal(first.officialMatchCount,1);assert.equal(first.players[0].appearances,1);assert.deepEqual(aggregateOfficialStatistics(...args),first);
});
test('minutes use each recorded period, retain added time and exclude breaks',()=>{
 const withAdded=periods.map((p,i)=>({...p,elapsed_milliseconds:(i?28:27)*60000}));
 assert.equal(recordedPlayingMinutes(true,[],withAdded),55);
 assert.equal(recordedPlayingMinutes(true,[event('out','SUBSTITUTION_OUT','p',{phase:'FIRST_HALF',period_elapsed_seconds:600})],periods),10);
 assert.equal(recordedPlayingMinutes(false,[event('in','SUBSTITUTION_IN','p',{phase:'FIRST_HALF',period_elapsed_seconds:900})],periods),35);
});
test('missing or inconsistent timing stays unknown instead of estimating minutes',()=>{
 assert.equal(recordedPlayingMinutes(true,[],[]),null);
 assert.equal(recordedPlayingMinutes(false,[event('in','SUBSTITUTION_IN','p',{minute:40})],periods),null);
 assert.equal(recordedPlayingMinutes(true,[event('out','SUBSTITUTION_OUT','p',{phase:'FIRST_HALF',period_elapsed_seconds:99999})],periods),null);
 assert.equal(sumStats([{appearances:1,minutesPlayed:null},{appearances:1,minutesPlayed:50}],'players').minutesPlayed,null);
});
test('second yellow dismissals count as two yellows and one red, direct reds stay separate',()=>{
 const s=aggregateOfficialStatistics([match],[event('y','YELLOW_CARD','p'),event('yy','SECOND_YELLOW_CARD','p'),event('r','RED_CARD','q')],[lineup('p',true),lineup('q',false)]);
 const total=sumStats(s.players,'players');assert.equal(total.yellowCards,2);assert.equal(total.secondYellowCards,1);assert.equal(total.directRedCards,1);assert.equal(total.redCards,2);
});
test('a correction replaces voided events; penalties, own goals and shootouts are not conflated',()=>{
 const m={...match,home_score:2,away_score:1};const events=[event('old','GOAL','old',{voided_at:'now'}),event('new','GOAL','new'),event('pen','PENALTY_GOAL','new'),event('og','OWN_GOAL','new'),event('shoot','SHOOTOUT_GOAL','new')];
 const a=aggregateOfficialStatistics([m],events,[lineup('new',true)]);assert.equal(a.players.find(p=>p.playerId==='new').goals,2);assert(!a.players.some(p=>p.playerId==='old'));assert.equal(a.teams.find(t=>t.teamId==='a').goalsFor,2);
 const b=aggregateOfficialStatistics([{...m,home_score:1}],events.map(e=>e.id==='pen'?{...e,voided_at:'corrected'}:e),[lineup('new',true)]);assert.equal(b.players[0].goals,1);assert.equal(b.teams.find(t=>t.teamId==='a').goalsFor,1);
});
test('administrative scores do not invent player goals or appearances',()=>{
 const s=aggregateOfficialStatistics([{...match,home_score:3,forfeit:true}],[],[lineup('p',true)],periods);assert.equal(s.administrativeScoreGoals,3);assert.equal(s.players[0].goals,0);assert.equal(s.players[0].appearances,0);
});
test('an approved final alone does not award career medals before official tournament completion',()=>{
 const finals=[{...match,id:'final',stage:'KNOCKOUT',bracket_round:3,winner_team_id:'a'},{...match,id:'third',stage:'KNOCKOUT',slot_type:'THIRD_PLACE',bracket_round:3,home_team_id:'c',away_team_id:'d',winner_team_id:'d'}];
 assert.deepEqual(officialPodium({status:'IN_PROGRESS',competitionFormat:'KNOCKOUT'},finals),[]);
 assert.deepEqual(officialPodium({status:'COMPLETED',competitionFormat:'KNOCKOUT'},finals),[{teamId:'a',rank:1},{teamId:'b',rank:2},{teamId:'d',rank:3}]);
});
test('no joint third place or individual awards are inferred; an unapproved final stays unresolved',()=>{
 const matches=[{...match,id:'semi',stage:'KNOCKOUT',bracket_round:1,winner_team_id:'a'},{...match,id:'final',stage:'KNOCKOUT',bracket_round:2,result_status:'PENDING',winner_team_id:null}];
 assert.deepEqual(officialPodium({status:'COMPLETED',competitionFormat:'KNOCKOUT'},matches),[]);
 assert.deepEqual(officialPodium({status:'COMPLETED',competitionFormat:'ROUND_ROBIN'},[],[{teamId:'a',groupRank:1},{teamId:'b',groupRank:0}]),[{teamId:'a',rank:1}]);
});
test('team rates use real approved results; career aggregation preserves old and new team contributions',()=>{
 const s=aggregateOfficialStatistics([match,{...match,id:'m2',home_score:2,away_score:0}],[],[]);const a=s.teams.find(t=>t.teamId==='a');assert.equal(a.played,2);assert.equal(a.won,1);assert.equal(a.drawn,1);assert.equal(a.winRate,50);assert.equal(a.goalDifference,2);
 const total=sumStats([{appearances:2,starts:1,substituteAppearances:1,goals:2,minutesPlayed:60},{appearances:1,starts:1,goals:1,minutesPlayed:50}],'players');assert.equal(total.appearances,3);assert.equal(total.goals,3);assert.equal(total.minutesPlayed,110);assert.equal(total.assists,null);
});
