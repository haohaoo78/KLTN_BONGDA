"use strict";
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const {createContext}=require('../system-test-data/runtime.cjs');
async function main(){const root=path.resolve(__dirname,'../..'),file=path.join(root,'output/acceptance-20261204/C10-C12-crew-reports.json'),c=await createContext(root,{runId:'20261203162011685',resume:true});let report;try{report=JSON.parse(await fs.readFile(file,'utf8'));}catch{report={startedAt:new Date().toISOString(),matches:[]};}const save=()=>fs.writeFile(file,JSON.stringify(report,null,2));
 async function rejected(fn,status){try{await fn();throw Error('Unauthorized operation was accepted');}catch(e){assert.equal(e.status,status,e.message);return {status:e.status,code:e.body?.error?.code};}}
 try{if(report.error){(report.previousAttempts??=[]).push({error:report.error,at:new Date().toISOString()});delete report.error;}for(const [i,id]of ['69ef29b4-f0ce-43df-92f8-88d81228b5f8','8f52bac7-02e9-4959-bd32-1230bf3d2f74','6bc4d563-1fef-467f-8186-518f8b7c0445'].entries()){
  let row=report.matches.find(r=>r.matchId===id);if(row?.status==='PASS'){console.log('KEEP completed crew '+row.crewSize);continue;}if(!row){row={matchId:id,crewSize:i+2,status:'RUNNING'};report.matches.push(row);await save();}
  const base=`/matches/${id}`,clock=async()=>(await c.api('referee01','GET',base+'/clock')).clock,act=async(action,options={})=>{const cur=await clock();return(await c.api('referee01','POST',base+'/clock-actions',{action,expectedVersion:cur.version,...options})).clock;},demo=async(action)=>{const cur=await clock(),d=await c.api('referee01','GET',base+'/demo-time');return c.api('referee01','POST',base+'/demo-time',{action,expectedRevision:d.revision,expectedClockVersion:cur.version});};
  const context=await c.api('referee01','GET',base+'/referee-context'),duration=context.operationRules.rules.values.periodMinutes*60;assert(duration>0);let now=await clock();
  for(const phase of ['FIRST_HALF','SECOND_HALF']){
   if(now.phase===phase){if(now.elapsedSeconds<duration){await demo('PERIOD_END');now=await clock();}if(!now.addedTimeDeclaredAt)now=await act('DECLARE_ADDED_TIME',{addedTimeSeconds:0});if(now.elapsedSeconds<duration+(now.addedTimeSeconds??0))await demo('PERIOD_END');now=await act('END_PERIOD');}
   if(now.phase==='HALF_TIME'){if(Date.parse(now.breakEndsAt)>Date.parse(now.serverNow)){row.earlySecondHalfDenied=await rejected(()=>act('START_NEXT_PERIOD'),409);assert.equal(row.earlySecondHalfDenied.code,'CLOCK_BREAK_NOT_COMPLETE');await demo('HALF_TIME_END');}now=await act('START_NEXT_PERIOD');assert(now.displayElapsedSeconds>=duration);assert(now.displayElapsedSeconds<duration+60);}
  }
  if(now.phase==='REGULATION_COMPLETE')now=await act('END_MATCH');assert.equal(now.phase,'ENDED');row.clockEnd={phase:now.phase,displayElapsedSeconds:now.displayElapsedSeconds};await save();console.log('Finished on-field crew '+row.crewSize);
  const writer=i===0?'referee02':i===2?'referee04':'referee01',fields={matchId:id,notes:'Nghiệm thu tổ '+row.crewSize+' trọng tài: biên bản tổng hợp từ sự kiện đã ghi; không nhập tỷ số hoặc thống kê giả.',requiresOrganizerReview:i===1},getReport=async()=>(await c.api('referee01','GET',base+'/report/manage')).report;
  let current=await getReport();
  if(i===1&&!row.assistantReportDenied){row.assistantReportDenied=await rejected(()=>c.api('referee02','POST','/match-reports',{...fields,action:'SAVE_DRAFT',expectedVersion:current?.version??0,operationId:c.id('crew:denied-report:'+id)}),403);await save();}
  if(!current||current.status==='DRAFT'||current.status==='REVISION_REQUIRED'){
   current=(await c.api(writer,'POST','/match-reports',{...fields,action:'SUBMIT',expectedVersion:current?.version??0,operationId:c.id(`crew:report-submit:${id}:${current?.version??0}`)})).report;assert.equal(current.status,'PENDING');row.submittedBy=writer;await save();
  }
  if(current.status!=='APPROVED'){
   if(!row.nonFinalConfirmDenied){row.nonFinalConfirmDenied=await rejected(()=>c.api('referee02','POST',`/match-reports/${current.id}/confirm`,{expectedVersion:current.version,operationId:c.id('crew:denied-confirm:'+id),decision:'APPROVE'}),403);await save();}
   if(i===0&&!row.revisionRequested){current=(await c.api('referee01','POST',`/match-reports/${current.id}/confirm`,{expectedVersion:current.version,operationId:c.id('crew:request-revision:'+id),decision:'REQUEST_CHANGES',reason:'Bổ sung mô tả phối hợp giữa trọng tài chính và thư ký; giữ nguyên dữ liệu sự kiện.'})).report;assert.equal(current.status,'REVISION_REQUIRED');row.revisionRequested=true;await save();current=(await c.api(writer,'POST','/match-reports',{...fields,notes:fields.notes+' Đã đối chiếu và bổ sung mô tả phối hợp theo yêu cầu trọng tài chính.',action:'SUBMIT',expectedVersion:current.version,operationId:c.id('crew:report-resubmit:'+id)})).report;assert.equal(current.status,'PENDING');}
   if(i===1){row.nonOrganizerApprovalDenied=await rejected(()=>c.api('referee01','POST',`/match-reports/${current.id}/confirm`,{expectedVersion:current.version,operationId:c.id('crew:needs-btc:'+id),decision:'APPROVE'}),409);assert.equal(row.nonOrganizerApprovalDenied.code,'REPORT_ORGANIZER_REVIEW_REQUIRED');current=(await c.api('btc','PUT',`/match-reports/${current.id}/review`,{status:'APPROVED',expectedVersion:current.version,operationId:c.id('crew:btc-approve:'+id),reviewNote:'BTC đối chiếu hồ sơ ngoại lệ, sự kiện, thời gian và tổ trọng tài; công nhận kết quả đúng quyền.'})).report;row.approvedBy='btc';}
   else{current=(await c.api('referee01','POST',`/match-reports/${current.id}/confirm`,{expectedVersion:current.version,operationId:c.id('crew:final-confirm:'+id),decision:'APPROVE'})).report;row.approvedBy='referee01';}
  }
  assert.equal(current.status,'APPROVED');const official=await c.api(null,'GET',base+'/live-state');assert.equal(official.match.status,'VERIFIED');
  // The shared browser remains interactive: retain additional valid events rather
  // than forcing the API scenario's initial 1-0 score over the real match.
  const goals=official.events.filter(e=>e.eventType==='GOAL');
  const counted={home:goals.filter(e=>e.teamId===context.match.homeTeamId).length,away:goals.filter(e=>e.teamId===context.match.awayTeamId).length};
  assert.equal(official.result.homeScore,counted.home);assert.equal(official.result.awayScore,counted.away);assert.deepEqual(official.stageScores.total,counted);
  const snapshot=current.submissionSnapshots.at(-1).result;assert.equal(snapshot.homeScore,counted.home);assert.equal(snapshot.awayScore,counted.away);
  row.actualGoalCount=counted;row.report=current;row.officialResult=official.result;row.status='PASS';await save();console.log('PASS report crew '+row.crewSize+' submitted by '+writer+' approved by '+row.approvedBy+' score '+counted.home+'-'+counted.away);
 }
 report.passed=true;report.finishedAt=new Date().toISOString();delete report.error;await save();
 }catch(e){report.passed=false;report.error={message:e.message,code:e.body?.error?.code};await save();throw e;}finally{await c.closePools();}}
module.exports={main};
