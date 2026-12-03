const test=require('node:test'),assert=require('node:assert/strict');
const {matchTimeLabel}=require('../dist/lib/matchTimeLabel');
function inUTC(work){const previous=process.env.TZ;process.env.TZ='UTC';try{work()}finally{if(previous===undefined)delete process.env.TZ;else process.env.TZ=previous}}
test('referee request deadlines match the UI in UTC+7 even in a UTC container',()=>{
 inUTC(()=>assert.match(matchTimeLabel('2026-12-04T03:52:00Z'),/10:52:00/));
});
test('UTC evening deadlines display the correct following local date',()=>{
 inUTC(()=>{const label=matchTimeLabel('2026-12-03T20:00:00Z');assert.match(label,/03:00:00/);assert.match(label,/4\/12\/2026/)});
});
