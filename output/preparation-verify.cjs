const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const report=fs.readFileSync('docs/PRE_MATCH_LINEUP_E2E_TEST_REPORT.md','utf8'),cases=require('./preparation-audit/report-cases.json');
assert.equal(new Set(cases.map(c=>c.id)).size,cases.length,'Case IDs must be unique');
for(const c of cases){assert(['PASS','BLOCKED','FAIL'].includes(c.status));assert(c.fixture&&c.actor&&c.steps&&c.expected&&c.actual&&c.cause&&c.source);if(c.status==='PASS')assert(['UI+API','API'].includes(c.mode));}
const missing=[];for(const m of report.matchAll(/\]\(([^)]+)\)/g)){const href=m[1].split('#')[0];if(!/^https?:/.test(href)&&!fs.existsSync(path.resolve('docs',href)))missing.push(href)}assert.deepEqual(missing,[],'Every evidence/source link must exist');
const db=require('./preparation-audit/database-after.json');assert.deepEqual(db.unrelatedDemoChanges,[]);assert.deepEqual(db.scheduleChanges,[]);assert(db.notifications.length>0);
const counts=cases.reduce((a,c)=>(a[c.status]=(a[c.status]??0)+1,a),{});console.log(JSON.stringify({cases:cases.length,counts,missingEvidence:missing.length,notifications:db.notifications.length,scheduleChanges:db.scheduleChanges.length,unrelatedDemoChanges:db.unrelatedDemoChanges.length}));
