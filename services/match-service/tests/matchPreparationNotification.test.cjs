const test=require('node:test'),assert=require('node:assert/strict');
process.env.DATABASE_URL='postgresql://unused@127.0.0.1:1/preparation_unit';
const {notifyMatchCaptains}=require('../dist/services/matchPreparationNotification');

test('preparation notice reaches each captain once without sending email',async()=>{
 const original=global.fetch,calls=[];
 global.fetch=async(url,options)=>{
  calls.push({url:String(url),options});
  if(String(url).includes('captain-notification-recipient'))return {ok:true,json:async()=>({userId:String(url).includes('/home/')?'captain-home':'captain-away'})};
  return {ok:true};
 };
 try{
  assert.deepEqual(await notifyMatchCaptains(['home','away','home'],'match','tournament','Chuẩn bị','Còn 3 phút','event:1'),[]);
  const notices=calls.filter(call=>call.url.endsWith('/internal/notifications'));
  assert.equal(notices.length,2);
  assert.deepEqual(notices.map(call=>JSON.parse(call.options.body).userId).sort(),['captain-away','captain-home']);
  assert(notices.every(call=>JSON.parse(call.options.body).data.matchId==='match'));
  assert(notices.every(call=>JSON.parse(call.options.body).idempotencyKey.includes('event:1')));
  assert(!calls.some(call=>call.url.includes('/email/')));
 }finally{global.fetch=original;}
});
