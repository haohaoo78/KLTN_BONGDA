const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
const moduleSource=ts.transpileModule(readFileSync(path.resolve(__dirname,'../src/utils/refereeMatchView.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const loaded={exports:{}};
new Function('exports','module',moduleSource)(loaded.exports,loaded);
const {groupRefereeMatches}=loaded.exports;
test('final and third-place fixtures sharing round 3 remain separately labelled',()=>{
 const input=[{id:'bronze',stage:'KNOCKOUT',roundNumber:3,round:'Tranh hạng ba'},{id:'final',stage:'KNOCKOUT',roundNumber:3,round:'Chung kết'}];
 const groups=groupRefereeMatches(input,'KNOCKOUT');
 assert.equal(groups.length,2);
 assert.equal(groups.find(g=>g.title.endsWith('Chung kết')).fixtures[0].id,'final');
 assert.equal(groups.find(g=>g.title.endsWith('Tranh hạng ba')).fixtures[0].id,'bronze');
 assert.notEqual(groups[0].key,groups[1].key);
});
test('group-stage fixtures keep group, leg and round grouping',()=>{
 const input=[{id:'a1',stage:'GROUP',groupName:'Bảng A',roundNumber:1,round:'Bảng A · Vòng 1',leg:1},{id:'a2',stage:'GROUP',groupName:'Bảng A',roundNumber:1,round:'Bảng A · Vòng 1',leg:1},{id:'a3',stage:'GROUP',groupName:'Bảng A',roundNumber:1,round:'Bảng A · Vòng 1',leg:2},{id:'b1',stage:'GROUP',groupName:'Bảng B',roundNumber:1,round:'Bảng B · Vòng 1',leg:1}];
 const groups=groupRefereeMatches(input,'GROUP_AND_KNOCKOUT');
 assert.deepEqual(groups.map(g=>g.fixtures.map(f=>f.id)),[['a1','a2'],['a3'],['b1']]);
});
