import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const source=fs.readFileSync(new URL('../src/utils/administrationReportExport.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {reportCsv}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
test('report export preserves Vietnamese, line breaks, comma and quote characters',()=>{
 assert.equal(reportCsv([['Giải đấu','Nội dung'],['Sân Cỏ','Mô tả, "đầy đủ"\nBổ sung']]),'\uFEFF"Giải đấu","Nội dung"\r\n"Sân Cỏ","Mô tả, ""đầy đủ""\nBổ sung"');
});
test('untrusted report text cannot become an Excel formula',()=>{
 for(const text of ['=HYPERLINK("bad")','+SUM(1,2)','-1+2','@SUM(1,2)',' \t=1+1','\n+1'])assert(reportCsv([[text]]).startsWith('\uFEFF"\''));
 assert.equal(reportCsv([[null,undefined,3]]),'\uFEFF"","","3"');
});
