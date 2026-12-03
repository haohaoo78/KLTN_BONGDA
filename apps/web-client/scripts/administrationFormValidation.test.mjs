import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const source=fs.readFileSync(new URL('../src/components/administrationFormValidation.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {dossierTextError}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
test('complaint and supplement reject whitespace and short grounds without changing their API limits',()=>{
 assert(dossierTextError('  ','Nội dung',5,4000));
 assert(dossierTextError(' 1234 ','Nội dung',5,4000));
 assert.equal(dossierTextError(' 12345 ','Nội dung',5,4000),'');
 assert.equal(dossierTextError('a'.repeat(4000),'Nội dung',5,4000),'');
 assert(dossierTextError('a'.repeat(4001),'Nội dung',5,4000));
 assert.equal(dossierTextError('X','Lý do kháng nghị',1,4000),'');
});
