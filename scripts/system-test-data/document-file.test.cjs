"use strict";
const test=require('node:test'),assert=require('node:assert/strict');
const {writeDocumentFile}=require('./document-file.cjs');
test('a transient Windows file lock is retried without truncating the published guide',async()=>{
 let renamed=0,waited=0;const calls=[];
 await writeDocumentFile('guide.md','new complete content',{fs:{async writeFile(file,text){assert.notEqual(file,'guide.md');assert.equal(text,'new complete content');calls.push('write');},async rename(){if(++renamed===1)throw Object.assign(Error('locked'),{code:'UNKNOWN'});calls.push('publish');},async unlink(){calls.push('cleanup');}},async wait(){waited++;}});
 assert.equal(waited,1);assert.deepEqual(calls,['write','write','publish','cleanup']);
});
test('persistent permission failure is bounded and temporary files are cleaned',async()=>{
 let attempts=0,cleaned=false;
 await assert.rejects(writeDocumentFile('guide.md','text',{fs:{async writeFile(){attempts++;throw Object.assign(Error('denied'),{code:'EACCES'});},async unlink(){cleaned=true;}},async wait(){}}),{code:'EACCES'});
 assert.equal(attempts,7);assert.equal(cleaned,true);
});
test('disk full fails immediately without pretending that a guide was published',async()=>{
 let attempts=0;
 await assert.rejects(writeDocumentFile('guide.md','text',{fs:{async writeFile(){attempts++;throw Object.assign(Error('full'),{code:'ENOSPC'});},async unlink(){}},async wait(){throw Error('must not retry');}}),{code:'ENOSPC'});
 assert.equal(attempts,1);
});
