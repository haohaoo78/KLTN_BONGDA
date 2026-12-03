import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
const require=createRequire(import.meta.url), ts=require('typescript');
const source=readFileSync(new URL('../src/utils/squadEditorValidation.ts',import.meta.url),'utf8');
const module={exports:{}};
new Function('exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(module.exports);
const {squadEntryIssues,editableSquadEntries,mergeDirtySquadWorkspace}=module.exports;
const roster={players:[{id:'a',eligible:true,reasons:[]},{id:'b',eligible:true,reasons:[]},{id:'c',eligible:false,reasons:['Treo giò trận này.']}]};
const rules={rules:{values:{shirtNumbers:'UNIQUE_1_99',lineupEditMinutes:10,lineupSubmissionMinutes:30}},missing:{LINEUP:[]}};
const entry=(id,number,starting=true)=>({playerId:id,jerseyNumber:number,position:'GK',isStarting:starting});
const workspace=(extra={})=>({roster,rules,match:{status:'SCHEDULED'},schedule:{status:'PUBLISHED',scheduledDate:'2030-01-01T12:00:00Z'},tournament:{status:'PREPARING'},squad:{status:'SUBMITTED',submittedAt:'2030-01-01T10:00:00Z',lockedAt:null,...extra}});
test('dirty selections receive a referee grant and revision when the saved lineup is unchanged',()=>{
 const previous=workspace({revision:1,entries:[entry('a',1)]}),incoming=workspace({revision:2,entries:[entry('a',1)],status:'CHANGES_REQUESTED',lateSubmissionRequest:{status:'OPEN'}});
 const merged=mergeDirtySquadWorkspace(previous,incoming);assert.equal(merged.squad.revision,2);assert.equal(merged.squad.status,'CHANGES_REQUESTED');assert.equal(merged.squad.lateSubmissionRequest.status,'OPEN');assert.equal(merged.squad.entries,previous.squad.entries);
});
test('a different remote submission cannot silently become the base revision of unsent local edits',()=>{
 const previous=workspace({revision:1,entries:[entry('a',1)]}),incoming=workspace({revision:2,entries:[entry('a',88)]});
 const merged=mergeDirtySquadWorkspace(previous,incoming),again=mergeDirtySquadWorkspace(merged,incoming);assert.equal(merged.squad.revision,1);assert.equal(again.squad.revision,1);assert.equal(again.squad.entries[0].jerseyNumber,1);
});
test('duplicate numbers mark both starter and substitute, and clear when fixed',()=>{
 assert.deepEqual(squadEntryIssues([entry('a',8),entry('b',8,false)],roster,rules).map(issue=>issue.playerId),['a','b']);
 assert.equal(squadEntryIssues([entry('a',8),entry('b',9,false)],roster,rules).length,0);
});
test('blank, fractional and out-of-range jersey numbers are reported per player',()=>{
 for(const number of [null,0,-1,1.5,100])assert.equal(squadEntryIssues([entry('a',number)],roster,rules).length,1);
 assert.equal(squadEntryIssues([entry('a',100)],roster,{...rules,rules:{values:{shirtNumbers:'UNIQUE'}}}).length,0);
});
test('suspended players and players outside the roster remain invalid',()=>{
 assert.match(squadEntryIssues([entry('c',3)],roster,rules)[0].message,/Treo giò/);
 assert.equal(squadEntryIssues([entry('unknown',4)],roster,rules)[0].code,'SQUAD_PLAYER_INELIGIBLE');
});
test('editable working copy drops suspended players without changing the submitted entries',()=>{
 const entries=[entry('a',1),entry('c',2)];
 assert.deepEqual(editableSquadEntries(workspace(),entries,Date.parse('2030-01-01T11:00:00Z')).map(entry=>entry.playerId),['a']);
 assert.equal(entries.length,2);
});
test('read-only, deadline-passed and locked versions are never silently changed',()=>{
 const entries=[entry('c',2)];
 assert.equal(editableSquadEntries(workspace(),entries,Date.parse('2030-01-01T11:51:00Z')),entries);
 assert.equal(editableSquadEntries(workspace({lockedAt:'2030-01-01T10:00:00Z'}),entries,Date.parse('2030-01-01T11:00:00Z')),entries);
 const data=workspace();data.match.status='IN_PROGRESS';
 assert.equal(editableSquadEntries(data,entries,Date.parse('2030-01-01T11:00:00Z')),entries);
});
test('referee correction and late submission permit editing only before their deadlines',()=>{
 const entries=[entry('a',1),entry('c',2)];
 assert.equal(editableSquadEntries(workspace({status:'CHANGES_REQUESTED'}),entries,Date.parse('2030-01-01T11:55:00Z')).length,1);
 const late=workspace({submittedAt:null,status:'DRAFT',lateSubmissionRequest:{status:'OPEN',deadlineAt:'2030-01-01T11:58:00Z'}});
 assert.equal(editableSquadEntries(late,entries,Date.parse('2030-01-01T11:55:00Z')).length,1);
 assert.equal(editableSquadEntries(late,entries,Date.parse('2030-01-01T11:59:00Z')),entries);
 assert.equal(editableSquadEntries(workspace({status:'CHANGES_REQUESTED'}),entries,Date.parse('2030-01-01T12:00:00Z')),entries);
});
