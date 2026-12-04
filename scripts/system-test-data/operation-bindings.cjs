"use strict";
// Use published versions and ordinary BTC APIs only. Never change regulations,
// replace existing bindings, or touch fixtures which already have sporting data.
function planOperationBindings(matches,versions){
 const batches=new Map();
 for(const match of matches){
  if(match.supplementId||!match.eligible)continue;
  if(match.needsBaseVersionConfirmation||!Number.isInteger(match.baseRegulationVersion))throw Error('Cannot automatically bind a fixture without its official base regulation version: '+match.matchId);
  const published=versions.filter(v=>v.status==='PUBLISHED'&&v.baseRegulationVersion===match.baseRegulationVersion).sort((a,b)=>b.revision-a.revision)[0];
  if(!published)throw Error('No published supplement matches fixture base regulation version: '+match.matchId);
  const batch=batches.get(published.id)??{supplementId:published.id,matches:[]};
  batch.matches.push({matchId:match.matchId,expectedBindingRevision:match.bindingRevision});batches.set(published.id,batch);
 }
 return [...batches.values()];
}
async function ensureOperationBindings(c,tournamentId,actor='btc'){
 const base=`/tournaments/${tournamentId}`;
 const responses=await Promise.allSettled([c.api(actor,'GET',base+'/fixtures/operation-rules'),c.api(actor,'GET',base+'/regulation-operation-rules')]);
 for(const r of responses)if(r.status==='rejected')throw r.reason;
 const candidates=responses[0].value.matches,versions=responses[1].value.versions;
 const batches=planOperationBindings(candidates,versions),applied=[];
 for(const batch of batches){const result=await c.api(actor,'POST',base+'/fixtures/operation-rules/apply',{...batch,reason:'Script liên kết đúng bản bổ sung đã công bố với trận chưa có dữ liệu tác nghiệp; giữ nguyên nội dung điều lệ.'});applied.push(...result.appliedMatchIds);}
 const after=(await c.api(actor,'GET',base+'/fixtures/operation-rules')).matches;
 const pending=after.filter(m=>m.eligible&&!m.supplementId);
 if(pending.length)throw Error('Published fixture rule binding is incomplete: '+pending.length);
 return {appliedMatchIds:applied,alreadyBoundCount:after.filter(m=>m.supplementId).length,untouchedLockedCount:after.filter(m=>!m.eligible).length};
}
module.exports={planOperationBindings,ensureOperationBindings};
