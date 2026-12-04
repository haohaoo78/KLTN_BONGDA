"use strict";
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {createContext}=require('../system-test-data/runtime.cjs');
async function main(){
 const root=path.resolve(__dirname,'../..'),c=await createContext(root,{runId:'20261203162011685',resume:true}),file=path.join(root,'output/acceptance-20261204/F08-F11-complaint.json');
 let result;try{result=JSON.parse(await fs.readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;result={startedAt:new Date().toISOString(),checks:[]};}
 const save=()=>fs.writeFile(file,JSON.stringify(result,null,2));
 async function check(id,fn){if(result.checks.some(x=>x.id===id&&x.status==='PASS'))return;const row={id,status:'RUNNING'};result.checks.push(row);try{row.evidence=await fn();row.status='PASS';console.log('PASS '+id);}catch(e){row.status='FAIL';row.error={code:e.body?.error?.code,message:e.message};throw e;}finally{await save();}}
 async function denied(user,method,url,body,status,codes){try{await c.api(user,method,url,body);assert.fail('Expected rejection: '+url);}catch(e){assert.equal(e.status,status,e.message);if(codes)assert(codes.includes(e.body?.error?.code),JSON.stringify(e.body));return {status:e.status,code:e.body?.error?.code};}}
 try{
  const matchId=c.state.finalMatchId,tournamentId=c.state.tournaments.TEST04.id,teamId=c.state.teams.T01.id;
  const body={matchId,tournamentId,teamId,complaintType:'OFFICIATING',description:'Nghiệm thu hồ sơ: đội đề nghị BTC đối chiếu trình tự ghi nhận hai trường hợp truất quyền trong trận chung kết với biên bản và lịch sử sự kiện.',evidence:'Tham chiếu biên bản chính thức và các sự kiện thẻ của chính trận này; không đính kèm chứng cứ giả.'};
  const list=async()=> (await c.api('btc','GET',`/tournaments/${tournamentId}/complaints`)).complaints;
  const current=async()=>{const x=(await list()).find(x=>x.id===result.complaintId);assert(x,'Complaint must persist');return x;};
  await check('F09.WRONG_OWNER',()=>denied('t05.captain','POST','/complaints',body,403));
  await check('F08.SUBMIT',async()=>{let x=(await list()).find(x=>x.matchId===matchId&&x.description===body.description);if(!x)x=(await c.api('t01.captain','POST','/complaints',body)).complaint;assert.equal(x.status,'PENDING');result.complaintId=x.id;return x;});
  const url=`/complaints/${result.complaintId}`;
  await check('F09.DUPLICATE',()=>denied('t01.captain','POST','/complaints',body,409,['COMPLAINT_DUPLICATE']));
  await check('F11.NO_DECISION',()=>denied('t01.captain','POST',url+'/appeals',{description:'Đề nghị xem xét khi chưa có quyết định.'},409,['COMPLAINT_REVIEW_TIME_MISSING','COMPLAINT_NOT_APPEALABLE']));
  await check('F08.UNDER_REVIEW',async()=>{const x=await current();return (await c.api('btc','PUT',url+'/review',{status:'UNDER_REVIEW',expectedVersion:x.version,decisionReason:'BTC tiếp nhận và đối chiếu biên bản chính thức của trận.'})).complaint;});
  await check('F08.NEEDS_SUPPLEMENT',async()=>{const x=await current(),after=(await c.api('btc','PUT',url+'/review',{status:'NEEDS_SUPPLEMENT',expectedVersion:x.version,decisionReason:'Đề nghị đội nêu cụ thể hai tình huống cần đối chiếu với lịch sử thẻ hiện có.'})).complaint;assert.equal(after.status,'NEEDS_SUPPLEMENT');return after;});
  await check('F08.SUPPLEMENT',async()=>{const x=await current(),input={expectedVersion:x.version,description:'Hai tình huống cần đối chiếu là vàng thứ hai của cầu thủ áo 4 và đỏ trực tiếp của cầu thủ áo 6; nguồn chứng cứ là sự kiện đã được ghi nhận trong trận.'};const after=(await c.api('t01.captain','POST',url+'/supplements',input)).complaint;assert.equal(after.status,'UNDER_REVIEW');const repeated=(await c.api('t01.captain','POST',url+'/supplements',input)).complaint;assert.equal(repeated.version,after.version);return after;});
  await check('F08.REJECTED',async()=>{const x=await current(),after=(await c.api('btc','PUT',url+'/review',{status:'REJECTED',expectedVersion:x.version,decisionReason:'BTC đã đối chiếu các sự kiện và biên bản: hai trường hợp truất quyền được ghi nhận đầy đủ, chưa có căn cứ thay đổi kết quả hoặc án theo hồ sơ này.',effect:{type:'NONE'}})).complaint;assert.equal(after.status,'REJECTED');return after;});
  await check('F10.APPEAL',async()=>{const after=(await c.api('t01.captain','POST',url+'/appeals',{description:'Đội đề nghị xem xét lại kết luận và xác nhận lịch sử kiểm tra của hai tình huống thẻ được bảo toàn.'})).appeal;assert.equal(after.status,'PENDING');assert.equal(after.originalDecision.status,'REJECTED');result.appealId=after.id;return after;});
  await check('F11.APPEAL_DUPLICATE',()=>denied('t01.captain','POST',url+'/appeals',{description:'Gửi lại cùng yêu cầu xem xét kết luận.'},409,['APPEAL_ALREADY_SUBMITTED']));
  await check('F10.DECISION',async()=>{const x=(await c.api('btc','PUT',`/complaint-appeals/${result.appealId}/review`,{status:'REJECTED',decisionReason:'Sau rà soát bổ sung lịch sử biên bản và sự kiện, BTC giữ nguyên kết luận; hồ sơ kháng nghị không cung cấp căn cứ thay đổi.'})).appeal;assert.equal(x.status,'REJECTED');assert.equal(x.finalDecision.outcome,'UPHELD');const received=(await c.api('t01.captain','GET',url+'/appeals')).appeal;assert.equal(received.id,x.id);assert.equal(received.status,'REJECTED');return received;});
  result.passed=true;result.finishedAt=new Date().toISOString();await save();
 }catch(e){result.passed=false;await save();throw e;}finally{await c.closePools();}
}
module.exports={main};
