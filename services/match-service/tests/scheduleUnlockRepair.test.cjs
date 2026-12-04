const {test}=require('node:test');
const assert=require('node:assert/strict');
process.env.SCHEDULING_DATABASE_URL ??= 'postgresql://unit:unit@127.0.0.1:1/unit';
process.env.DISCIPLINE_DATABASE_URL ??= 'postgresql://unit:unit@127.0.0.1:1/unit';
process.env.DATABASE_URL ??= 'postgresql://unit:unit@127.0.0.1:1/unit';
const {isOfficialScheduleUnlockOnly:unlockOnly}=require('../dist/scheduling/services/schedulingService');
const row={scheduledAt:'2026-12-22T07:08:00',venue:'court',durationMinutes:56,notes:'',slotId:'slot',locked:true,officialStatus:'DRAFT'};
test('an unchanged legacy draft can be unlocked before repairing its timing',()=>{
  assert.equal(unlockOnly({a:row,b:row},{a:{...row,locked:false},b:{...row}}),true);
});
test('unlock repair cannot move a match, change duration, remove rows or relock',()=>{
  for(const change of [{scheduledAt:'2026-12-22T08:08:00'},{venue:'other'},{durationMinutes:60},{notes:'changed'},{slotId:'other'}])
    assert.equal(unlockOnly({a:row},{a:{...row,locked:false,...change}}),false);
  assert.equal(unlockOnly({a:row,b:row},{a:{...row,locked:false}}),false);
  assert.equal(unlockOnly({a:{...row,locked:false}},{a:row}),false);
  assert.equal(unlockOnly({a:row},{a:row}),false);
});
test('published schedules cannot use the draft unlock exception',()=>{
  assert.equal(unlockOnly({a:{...row,officialStatus:'PUBLISHED'}},{a:{...row,locked:false}}),false);
});
