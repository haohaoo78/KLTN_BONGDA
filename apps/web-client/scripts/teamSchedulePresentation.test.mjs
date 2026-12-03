import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
const require=createRequire(import.meta.url),ts=require('typescript'),module={exports:{}};
new Function('exports',ts.transpileModule(readFileSync(new URL('../src/utils/teamSchedulePresentation.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(module.exports);
const {teamLineupView,matchesLineupFilter,groupTeamSchedule,scheduleMatchMeta,teamJourney}=module.exports;
const kickoff=Date.parse('2030-01-01T12:00:00Z');
const workspace=(squad={},extra={})=>({match:{status:'SCHEDULED'},schedule:{status:'PUBLISHED',scheduledDate:new Date(kickoff).toISOString()},tournament:{status:'IN_PROGRESS'},rules:{rules:{values:{lineupSubmissionMinutes:30,lineupEditMinutes:10}}},roster:{players:[{id:'p',fullName:'Player',eligible:true,reasons:[]}]},squad:{status:'DRAFT',revision:0,entries:[],submittedAt:null,valid:false,issues:[],...squad},...extra});
test('unprepared, saved draft and submitted retain distinct actions',()=>{
 assert.equal(teamLineupView(workspace(),kickoff-3600000).action,'Chuẩn bị đội hình');
 assert.equal(teamLineupView(workspace({revision:1}),kickoff-3600000).action,'Tiếp tục chuẩn bị');
 const view=teamLineupView(workspace({status:'SUBMITTED',submittedAt:'saved',valid:true}),kickoff-3600000);
 assert.equal(view.action,'Cập nhật đội hình');assert.equal(view.key,'SUBMITTED');assert.equal(view.deadline,kickoff-600000);
});
test('submission deadline differs from update deadline; expired drafts are not actionable',()=>{
 const draft=teamLineupView(workspace({revision:1}),kickoff-1200000);
 assert.equal(draft.editable,false);assert.equal(matchesLineupFilter(draft,'ACTION'),false);
 const submitted=teamLineupView(workspace({status:'SUBMITTED',submittedAt:'saved',valid:true}),kickoff-1200000);
 assert.equal(submitted.editable,true);
});
test('referee correction during preparation works only before kickoff and without commitment lock',()=>{
 const squad={status:'CHANGES_REQUESTED',submittedAt:'saved',valid:true};
 const correction=teamLineupView(workspace(squad),kickoff-300000);
 assert.equal(correction.action,'Xử lý yêu cầu');assert.equal(correction.editable,true);
 for(const [data,now] of [[workspace({...squad,lockedAt:'locked'}),kickoff-300000],[workspace(squad),kickoff]]) {
  const view=teamLineupView(data,now);assert.equal(view.editable,false);assert.equal(view.action,'Xem đội hình');assert.equal(matchesLineupFilter(view,'ACTION'),false);
 }
});
test('late grant is actionable only within actual grant deadline',()=>{
 const squad={lateSubmissionRequest:{status:'OPEN',deadlineAt:new Date(kickoff-120000).toISOString()}};
 assert.equal(teamLineupView(workspace(squad),kickoff-180000).action,'Nộp bổ sung đội hình');
 assert.equal(matchesLineupFilter(teamLineupView(workspace(squad),kickoff-60000),'ACTION'),false);
});
test('newly suspended submitted player overrides stale approval; reasons retained after lock',()=>{
 const data=workspace({status:'SUBMITTED',submittedAt:'saved',reviewedAt:'old',valid:true,entries:[{playerId:'p'}]},{roster:{players:[{id:'p',fullName:'Player',eligible:false,reasons:['Thẻ đỏ · treo giò 1 trận']}]}});
 const view=teamLineupView(data,kickoff-3600000);assert.equal(view.key,'UPDATE');assert.equal(view.invalidPlayers.length,1);assert.match(view.invalidPlayers[0].reasons[0],/Thẻ đỏ/);assert.equal(matchesLineupFilter(view,'APPROVED'),false);
 const locked=teamLineupView(data,kickoff);assert.equal(locked.key,'UPDATE');assert.equal(locked.editable,false);assert.match(locked.warning,/Liên hệ trọng tài/);
});
test('invalid submitted correction remains discoverable under both update and referee request filters',()=>{
 const view=teamLineupView(workspace({status:'CHANGES_REQUESTED',submittedAt:'saved',valid:false}),kickoff-300000);
 assert.equal(view.key,'UPDATE');assert.equal(view.action,'Xử lý yêu cầu');assert.equal(matchesLineupFilter(view,'CORRECTION'),true);assert.equal(matchesLineupFilter(view,'UPDATE'),true);assert.match(view.label,/Trọng tài yêu cầu chỉnh sửa/);
});
test('reviewed, checking and locked are separate without inventing backend statuses',()=>{
 assert.equal(teamLineupView(workspace({status:'SUBMITTED',submittedAt:'saved',valid:true,reviewedAt:'yes'}),kickoff-300000).key,'APPROVED');
 assert.equal(teamLineupView(workspace({status:'SUBMITTED',submittedAt:'saved',valid:true}),kickoff-300000).key,'CHECKING');
 assert.equal(teamLineupView(workspace({lockedAt:'yes'}),kickoff-3600000).key,'LOCKED');
});
test('publication and tournament/match status prevent edit rights',()=>{
 for(const extra of [{schedule:null},{tournament:{status:'COMPLETED'}},{match:{status:'IN_PROGRESS'}}])assert.equal(teamLineupView(workspace({},extra),kickoff-3600000).editable,false);
});
const tournament={id:'t',competitionFormat:'GROUP_AND_KNOCKOUT',status:'IN_PROGRESS'};
const matches=[{id:'g2',tournamentId:'t',stage:'GROUP',groupId:'a',leg:2,roundNumber:1},{id:'g1b',tournamentId:'t',stage:'GROUP',groupId:'a',leg:1,roundNumber:2},{id:'k',tournamentId:'t',stage:'KNOCKOUT',roundNumber:3},{id:'g1a',tournamentId:'t',stage:'GROUP',groupId:'a',leg:1,roundNumber:1}];
const metadata={fixtures:{bracket:[{id:'semi',matchId:'s',roundNumber:2,position:1,slotType:'STANDARD',winnerTeamId:'team'},{id:'final',matchId:'k',roundNumber:3,position:1,slotType:'STANDARD',homeTeamId:'team',winnerTeamId:null,homeSourceSlotId:'semi',homeSourceOutcome:'WINNER'}]},standings:{groups:[{groupId:'a',name:'Bảng A'}]}};
test('mixed grouping retains every historical group round and separates dynamic legs and knockout',()=>{
 const grouped=groupTeamSchedule(matches,new Map([['t',tournament]]),new Map([['t',metadata]]));
 assert.equal(grouped.length,3);assert.deepEqual(grouped[0].matches.map(m=>m.id),['g1a','g1b']);assert.match(grouped[1].title,/Lượt 2/);assert.match(grouped[2].title,/loại trực tiếp/);
 assert.deepEqual(grouped.flatMap(g=>g.matches).map(m=>m.id).sort(),matches.map(m=>m.id).sort());
 const filtered=groupTeamSchedule(matches.filter(m=>m.id==='k'),new Map([['t',tournament]]),new Map([['t',metadata]]));assert.equal(filtered.length,1);
});
test('round names and unknown opponent sources project official bracket structure',()=>{
 const meta=scheduleMatchMeta(matches[2],tournament,metadata);assert.equal(meta.round,'Chung kết');assert.equal(meta.homeSource,"Th\u1eafng B\u00e1n k\u1ebft \u00b7 Tr\u1eadn 1");
 const third={...metadata,fixtures:{bracket:[...metadata.fixtures.bracket,{matchId:'third',slotType:'THIRD_PLACE',roundNumber:3}]}};
 assert.equal(scheduleMatchMeta({id:'third',stage:'KNOCKOUT'},tournament,third).round,'Tranh hạng ba');
});
test('journey waits for official winner and completion before showing championship',()=>{
 assert.match(teamJourney('team',tournament,[],metadata),/suất thi đấu/);
 const complete={...tournament,status:'COMPLETED'};assert.doesNotMatch(teamJourney('team',complete,[],metadata),/Vô địch/);
 const official=structuredClone(metadata);official.fixtures.bracket[1].winnerTeamId='team';
 assert.equal(teamJourney('team',complete,[],official),'Vô địch · Hạng 1 chung cuộc');
});
test('group exit requires officially assigned qualification slots, never ranks alone',()=>{
 const meta={fixtures:{bracket:[]},standings:{groups:[{groupId:'a',complete:true,standings:[{teamId:'out',groupRank:4}]}]}};
 assert.equal(teamJourney('out',tournament,[],meta),'Đang tham gia giải');
 meta.fixtures.bracket.push({homeQualification:{groupId:'a'},homeTeamId:null});
 assert.equal(teamJourney('out',tournament,[],meta),'Đang tham gia giải');
 meta.fixtures.bracket[0].homeTeamId='qualified';
 assert.match(teamJourney('out',tournament,[],meta),/Kết thúc vòng bảng/);
});
