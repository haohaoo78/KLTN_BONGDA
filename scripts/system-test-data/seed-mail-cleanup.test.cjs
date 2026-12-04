"use strict";
const test=require('node:test'),assert=require('node:assert/strict');
const {abortSeedMail}=require('./reset.cjs');
function fixture(pending){
 const names=['auth-service','organization-service','tournament-service','match-service','notification-service','api-gateway','web-client'];
 const services=Object.fromEntries(names.map(name=>[name,{Id:name,Name:'/'+name,Image:'image-'+name,Config:{Env:['NODE_ENV=development']},HostConfig:{},Mounts:[],NetworkSettings:{Networks:{}},State:{Running:false}}]));
 const queries=[];const ctx={state:{runtimeSnapshot:{services},resetSafety:{preflightComplete:true,resetComplete:true,seedModeActive:true}},save:async()=>{},
  docker:async args=>{if(args[0]==='stop')return '';assert.equal(args[0],'inspect');const value=structuredClone(services[args[1]]);assert(value);if(args[1]==='auth-service')value.Config.Env=['NODE_ENV=test','EMAIL_VERIFICATION_REQUIRED=false'];if(args[1]==='notification-service')value.Config.Env=['NODE_ENV=test','MAIL_DELIVERY_MODE=disabled'];return JSON.stringify([value]);},
  sql:async(db,sql)=>{queries.push({db,sql});if(sql.startsWith('UPDATE')||sql.startsWith('DELETE')){assert.notEqual(db,'sfl_team','failed drain must not delete or forge completed organization work');return {rowCount:0};}
   if(sql.includes('FROM organization_notification_outbox'))return{rows:[{count:pending,pending,total:1628}]};
   if(sql.includes('FROM referee_assignment_email_attempts'))return{rows:[{pending:0,undispatched:0,uncertain:0,sent:0,other_failures:0,total:7}]};
   if(sql.includes('FROM referee_assignment_messages'))return{rows:[{pending:0,total:7}]};
   if(sql.includes('FROM email_delivery_logs'))return{rows:[{account_invitation_logs:0,assignment_pending:0,access_pending:0,assignment_sent:0,access_sent:0,uncertain:0}]};
   if(sql.includes('FROM referee_team_access_emails')||sql.includes('FROM referee_account_access_deliveries'))return{rows:[{pending:0,uncertain:0,sent:0}]};
   return {rows:[{count:0}]};
  }};return{ctx,queries};
}
test('failure cleanup retains eight in-app notifications and does not mark drain complete',async()=>{
 const {ctx,queries}=fixture(8);await abortSeedMail(ctx);assert.equal(ctx.state.resetSafety.mailAbortCleanup.preservedOrganization,8);assert.equal(ctx.state.resetSafety.mailAbortCleanup.cancelled.organization,0);assert.equal(ctx.state.resetSafety.mailDrained,false);assert(queries.length>0);
});
test('failure cleanup can verify zero pending mail without fabricating sent records',async()=>{
 const {ctx}=fixture(0);await abortSeedMail(ctx);assert.equal(ctx.state.resetSafety.mailDrained,true);assert.equal(ctx.state.resetSafety.mailAbortCleanup.preservedOrganization,0);
});
