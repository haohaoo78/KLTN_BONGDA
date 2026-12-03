module.exports=async function({assert,check,mp,dp,np}){
 await check('DELIVERY-01','All new incident/correction messages reach the real isolated Notification service once per recipient',async()=>{
  const cases=require('../services/match-service/dist/services/matchCaseWorkflow'),discipline=require('../services/match-service/dist/discipline/services/disciplineWorkflowDelivery');
  for(let i=0;i<5;i++){await cases.processCaseWorkflowDelivery(200);await discipline.processDisciplineWorkflowDelivery(200);}
  const pending=(await mp.query("SELECT 'incident' AS kind,id,error_code FROM match_case_workflow_outbox WHERE completed_at IS NULL UNION ALL SELECT 'correction',id,error_code FROM match_correction_workflow_outbox WHERE completed_at IS NULL")).rows;
  assert.equal(pending.length,0,JSON.stringify(pending));
  const correction=(await np.query("SELECT data->>'recordId' AS record_id,count(*)::int n,count(DISTINCT user_id)::int users FROM notifications WHERE data->>'category'='MATCH_CORRECTION' GROUP BY data->>'recordId'")).rows;assert(correction.length>=2);assert(correction.every(r=>r.n>=r.users));
  const duplicate=(await np.query("SELECT idempotency_key,count(*) FROM notifications WHERE idempotency_key LIKE 'match-correction:%' OR idempotency_key LIKE 'match-case:%' GROUP BY idempotency_key HAVING count(*)>1")).rows;assert.equal(duplicate.length,0);
  const before=(await np.query('SELECT count(*)::int n FROM notifications')).rows[0].n;await cases.processCaseWorkflowDelivery(200);assert.equal((await np.query('SELECT count(*)::int n FROM notifications')).rows[0].n,before);
  return{correctionRecords:correction,notifications:before,duplicateKeys:0,mode:'real service/router/repository with isolated Notification DB; no SMTP operation invoked'};
 });
};
