import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
function compile(file,imports=require){const m={exports:{}};new Function('require','module','exports',ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText)(imports,m,m.exports);return m.exports;}
const p=compile('../src/utils/fieldCheckPresentation.ts');
const players=Array.from({length:5},(_,i)=>({playerId:`p${i}`,fullName:`Cầu thủ ${i}`,jerseyNumber:i+1,position:i?'DEF':'GK',isStarting:i<3}));
const check=(id,status,reason=null)=>({playerId:id,status,reason,checkedBy:'ref',checkedAt:'2030-01-01T10:00:00Z'});
const squad=(checks=[],issues=[])=>({entries:players,fieldChecks:checks,issues,submittedAt:'2030-01-01T09:00:00Z',status:'SUBMITTED'});
test('unchecked shrinks after each check without dropping or duplicating players',()=>{
 const s=squad();assert.equal(p.fieldCheckProgress(players,s).unchecked,5);
 s.fieldChecks.push(check('p0','PRESENT_VALID'));assert.equal(p.fieldCheckProgress(players,s).unchecked,4);
 s.fieldChecks.push(check('p1','ABSENT','Chưa có mặt'));s.fieldChecks.push(check('p2','MISMATCH','Sai số áo'));
 assert.deepEqual(p.fieldCheckRows(players,s).map(r=>r.group),['valid','issues','issues','unchecked','unchecked']);
 assert.deepEqual(p.fieldCheckProgress(players,s),{total:5,unchecked:2,valid:1,absent:1,problems:1,starters:1});
 assert.equal(players.length,5);
});
test('new suspension overrides an earlier valid check and never counts as eligible',()=>{
 const s=squad([check('p0','PRESENT_VALID')],[{code:'SQUAD_PLAYER_INELIGIBLE',playerId:'p0',message:'Treo giò trận này'}]);
 const row=p.fieldCheckRows(players,s)[0];assert.equal(row.group,'issues');assert.equal(row.lockedReason,'Treo giò trận này');assert.equal(p.fieldCheckProgress(players,s).starters,0);
});
test('request preview includes current recorded problems with IDs, roles and exact reasons only',()=>{
 const s=squad([check('p0','PRESENT_VALID'),check('p1','ABSENT','Chưa có mặt'),check('p3','MISMATCH','Sai số áo'),check('removed','INELIGIBLE','Treo giò')]);
 const rows=p.fieldAdjustmentPlayers(players,s);assert.deepEqual(rows.map(r=>r.player.playerId),['p1','p3']);assert.equal(rows[1].player.isStarting,false);assert.equal(rows[1].check.reason,'Sai số áo');
});
test('two teams never share check status or progress',()=>{
 const other=players.map(v=>({...v,playerId:`away-${v.playerId}`}));const s=squad([check('p0','PRESENT_VALID')]);
 assert.equal(p.fieldCheckProgress(other,s).valid,0);assert.equal(p.fieldAdjustmentPlayers(other,s).length,0);
});
test('late arrival or corrected issue can return to valid without deleting the player',()=>{
 const s=squad([check('p0','ABSENT','Chưa đến sân')]);assert.equal(p.fieldCheckRows(players,s)[0].group,'issues');
 s.fieldChecks[0]=check('p0','PRESENT_VALID');assert.equal(p.fieldCheckRows(players,s)[0].group,'valid');assert.equal(p.fieldCheckProgress(players,s).absent,0);
});
test('preparation, kickoff, wait cutoff and final authority are separate permissions',()=>{
 const base={kickoff:2e12,now:2e12-3*60000,preparationMinutes:3,matchStatus:'SCHEDULED',authorized:true};
 assert.deepEqual(p.fieldCheckWindow({...base,now:base.now-1}),{open:false,canCheck:false,canRequest:false});
 assert.deepEqual(p.fieldCheckWindow(base),{open:true,canCheck:true,canRequest:true});
 assert.deepEqual(p.fieldCheckWindow({...base,now:base.kickoff}),{open:true,canCheck:true,canRequest:false});
 assert.deepEqual(p.fieldCheckWindow({...base,now:base.kickoff+15*60000}),{open:true,canCheck:false,canRequest:false});
 for(const extra of [{authorized:false},{matchStatus:'IN_PROGRESS'},{matchStatus:'VERIFIED'},{preparationMinutes:null}])assert.equal(p.fieldCheckWindow({...base,...extra}).canCheck,false);
});
const {renderToStaticMarkup}=require('react-dom/server'),React=require('react');
const {RefereeFieldCheckList}=compile('../src/components/referee/RefereeFieldCheckList.tsx',name=>name==='../../utils/fieldCheckPresentation'?p:require(name));
test('actual list renders the three ordered groups, roles, all statistics and locked suspended player',()=>{
 const html=renderToStaticMarkup(React.createElement(RefereeFieldCheckList,{players,squad:squad([check('p0','PRESENT_VALID')],[{code:'SQUAD_PLAYER_INELIGIBLE',playerId:'p0',message:'Đang bị treo giò'}]),editable:true,busy:false,onCheck:async()=>true}));
 assert(html.indexOf('is-unchecked')<html.indexOf('is-issues'));assert(html.indexOf('is-issues')<html.indexOf('is-valid'));
 assert.match(html,/Xuất phát hợp lệ/);assert.match(html,/Dự bị/);assert.match(html,/disabled="" title="Đang bị treo giò"/);assert.match(html,/Vắng mặt không đồng nghĩa phải thay cầu thủ/);
 assert.equal((html.match(/data-player-id=/g)||[]).length,5);
});
test('locked historical list remains readable and has no checking buttons',()=>{
 const html=renderToStaticMarkup(React.createElement(RefereeFieldCheckList,{players,squad:squad(players.map(v=>check(v.playerId,'PRESENT_VALID'))),editable:false,busy:false,onCheck:async()=>true}));
 assert.doesNotMatch(html,/<button/);assert.match(html,/Chỉ xem kết quả kiểm tra/);assert.equal((html.match(/data-player-id=/g)||[]).length,5);
});
