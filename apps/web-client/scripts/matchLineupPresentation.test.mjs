import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
function compile(file,imports=require){const m={exports:{}};const compiled=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}});assert.deepEqual(compiled.diagnostics?.filter(d=>d.category===ts.DiagnosticCategory.Error).map(d=>ts.flattenDiagnosticMessageText(d.messageText,'\n'))??[],[],file);new Function('require','module','exports',compiled.outputText)(imports,m,m.exports);return m.exports;}
const timing=compile('../../../packages/shared/src/matchTiming.ts');
const presentation=compile('../src/utils/matchLineupPresentation.ts',name=>name.includes('matchTiming')?timing:require(name));
const {sortedMatchLineup,matchLineupEvents,lineupEventDescription}=presentation;
const entry=(id,position,shirt,starting=true,teamId='home')=>({id:'entry-'+id,matchId:'match',teamId,playerId:id,position,jerseyNumber:shirt,isStarting:starting});
const event=(id,type,minute,playerId='p1',extra={})=>({id,matchId:'match',teamId:'home',playerId,eventType:type,minute,createdAt:'2030-01-01T12:00:00Z',description:null,...extra});
test('orders positions then match shirt, with aliases and unknown positions last, without mutating entries',()=>{
 const rows=[entry('p1','FWD',1),entry('p2','GK',20),entry('p3','DEF',9),entry('p4','MF',3),entry('p5','DF',2),entry('p6',null,4)];
 assert.deepEqual(sortedMatchLineup(rows,'match','home',true).map(v=>v.playerId),['p2','p5','p3','p4','p1','p6']);assert.equal(rows[0].playerId,'p1');
});
test('bench goalkeeper and substitute who enters remain in the official bench, with actual match shirts',()=>{
 const rows=[entry('gk','GK',1),entry('gk2','GK',30,false),entry('sub','FWD',44,false)];
 assert.deepEqual(sortedMatchLineup(rows,'match','home',true).map(v=>v.playerId),['gk']);assert.deepEqual(sortedMatchLineup(rows,'match','home',false).map(v=>v.jerseyNumber),[30,44]);
});
test('only current match and team entries are shown; never fall back to registered players',()=>{
 const rows=[entry('p1','GK',1),entry('away','GK',1,true,'away'),{...entry('else','MID',2),matchId:'other'}];
 assert.equal(sortedMatchLineup(rows,'match','home',true).length,1);assert.deepEqual(sortedMatchLineup(rows,'match',null,true),[]);assert.deepEqual(sortedMatchLineup([],'match','home',true),[]);
});
test('retains repeated goals and separate first-yellow and second-yellow events in official order',()=>{
 const events=[event('g2','GOAL',20),event('y2','SECOND_YELLOW_CARD',30),event('g1','GOAL',5),event('y1','YELLOW_CARD',10),event('other','RED_CARD',1,'other'),event('outside','GOAL',2,'p1',{teamId:'away'})];
 assert.deepEqual(matchLineupEvents(events,entry('p1','MID',5)).map(v=>v.id),['g1','y1','g2','y2']);assert.equal(events[0].id,'g2');
});
test('paired substitution marks belong only to their own player, without duplicating related events',()=>{
 const events=[event('out','SUBSTITUTION_OUT',40,'p1',{relatedPlayerId:'p2'}),event('in','SUBSTITUTION_IN',40,'p2',{relatedPlayerId:'p1'})];
 assert.deepEqual(matchLineupEvents(events,entry('p1','MID',1)).map(v=>v.id),['out']);assert.deepEqual(matchLineupEvents(events,entry('p2','MID',2,false)).map(v=>v.id),['in']);
});
test('tooltip includes phase, added time, partner and actual description; unknown time stays unknown',()=>{
 const players=new Map([['p2',{fullName:'Nguyễn Minh An'}]]);
 assert.match(lineupEventDescription(event('out','SUBSTITUTION_OUT',47,'p1',{phase:'FIRST_HALF',addedTimeSeconds:120,relatedPlayerId:'p2',description:'Thay người chiến thuật'}),players),/45\+2′.*Hiệp 1.*Nguyễn Minh An.*Thay người chiến thuật/);
 assert.match(lineupEventDescription(event('unknown','YELLOW_CARD',null),players),/Chưa ghi nhận thời điểm/);
});
const React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const {MatchLineupsView}=compile('../src/components/MatchLineupsView.tsx',name=>name.endsWith('.css')?{}:name.includes('matchLineupPresentation')?presentation:require(name));
const props=()=>({matchId:'match',homeTeamId:'home',awayTeamId:'away',lineups:[entry('p1','GK',8),entry('p2','GK',77,false),entry('p3','DEF',3,true,'away')],events:[],players:new Map([['p1',{fullName:'Nguyễn Họ Tên Đầy Đủ',teamRole:'CAPTAIN',position:'FWD',jerseyNumber:99}],['p2',{fullName:'Thủ môn dự bị',teamRole:'PLAYER'}]]),teamNames:new Map([['home','Đội nhà'],['away','Đội khách']]),teamLogos:new Map()});
test('real component has two shared titles, actual counts, prominent match shirt, full names and no management controls',()=>{
 const html=renderToStaticMarkup(React.createElement(MatchLineupsView,props()));
 assert.equal((html.match(/>Đội hình xuất phát<\/h3>/g)||[]).length,1);assert.equal((html.match(/>Cầu thủ dự bị<\/h3>/g)||[]).length,1);
 assert.equal((html.match(/data-player-id=/g)||[]).length,3);assert.match(html,/Nguyễn Họ Tên Đầy Đủ/);assert.match(html,/Số áo 8/);assert.doesNotMatch(html,/Số áo 99/);assert.doesNotMatch(html,/<button|<input|<select|public-player-avatar/);
 assert.match(html,/Đội trưởng theo thông tin đội đã công bố/);
});
test('many events keep one mark per event, combined yellow/red glyph and correct tooltip on each',()=>{
 const p=props();p.events=[event('g1','GOAL',2),event('g2','GOAL',4),event('y1','YELLOW_CARD',8),event('y2','SECOND_YELLOW_CARD',12)];
 const html=renderToStaticMarkup(React.createElement(MatchLineupsView,p));assert.equal((html.match(/data-event-id=/g)||[]).length,4);assert.match(html,/data-event-type="SECOND_YELLOW_CARD"/);assert.match(html,/Hai thẻ vàng dẫn đến thẻ đỏ · 12′/);
});
test('unpublished side shows its own message; unequal teams have no artificial player rows',()=>{
 const p=props();p.lineups=p.lineups.filter(v=>v.teamId==='home');const html=renderToStaticMarkup(React.createElement(MatchLineupsView,p));
 assert.equal((html.match(/Đội hình chưa được công bố/g)||[]).length,1);assert.equal((html.match(/data-player-id=/g)||[]).length,2);
 p.lineups=[];const empty=renderToStaticMarkup(React.createElement(MatchLineupsView,p));assert.equal((empty.match(/Đội hình chưa được công bố/g)||[]).length,2);assert.doesNotMatch(empty,/data-player-id=/);
});
test('captain marker only appears for a published captain included in the match lineup',()=>{
 const p=props();p.players.set('not-selected',{fullName:'Đội trưởng ngoài danh sách',teamRole:'CAPTAIN'});p.players.get('p1').teamRole='PLAYER';
 const html=renderToStaticMarkup(React.createElement(MatchLineupsView,p));assert.doesNotMatch(html,/Đội trưởng theo thông tin đội đã công bố/);assert.doesNotMatch(html,/Đội trưởng ngoài danh sách/);
});
