"use strict";
// Runs inside the existing Organization container, not a new service.
// Uses the normal worker (including its claims, retry backoff and idempotency).
const assert = require('node:assert/strict');
// Read-only probe, safe before backup/reset and with normal SMTP settings.
// It must never call processBatch or enqueue a notification.
function targetTeamDatabase(env) {
 assert.equal(env.SFL_DATA_MODE, 'demo');
 const database = JSON.parse(env.SFL_OFFICIAL_SEED_TARGETS ?? '{}').sfl_team;
 assert.match(database ?? '', /^sfl_demo_/);
 assert.equal(new URL(env.DATABASE_URL).pathname, '/' + database);
 return database;
}
async function checkRuntime(load, env = process.env) {
 const target = targetTeamDatabase(env);
 const {pool,processBatch,close}=load();
 try {
  assert.equal(typeof processBatch,'function','Organization worker export is unavailable');
  const result=(await pool.query(`SELECT current_database() AS database,
   count(*) FILTER (WHERE state IN ('PENDING','PROCESSING'))::int AS pending
   FROM organization_notification_outbox`)).rows[0];
  assert.equal(result.database,target);
  return {...result,workerAvailable:true,readOnly:true};
 } finally { await close(); }
}
async function drainBatch(command, env, load) {
 assert.equal(command.namespace, 'sanco-official-demo-v2');
 assert.equal(command.seedAuthorized, 'OFFICIAL_RESET_COMPLETED_EMAIL_DISABLED');
 assert.equal(env.SFL_OFFICIAL_SEED_NAMESPACE, command.namespace);
 assert.equal(env.SFL_OFFICIAL_SEED_RUN_ID, command.runId);
 assert(/^[A-Za-z0-9._-]+$/.test(command.runId ?? ''));
 targetTeamDatabase(env);
 assert(Array.isArray(command.userIds) && command.userIds.length === 524);
 assert.equal(new Set(command.userIds).size, 524);
 assert(command.userIds.every(id => /^[a-f0-9-]{36}$/i.test(id)));
 const {pool, processBatch, close} = load();
 try {
  const outside = await pool.query(`SELECT count(*)::int AS count FROM organization_notification_outbox
   WHERE state IN ('PENDING','PROCESSING') AND NOT (user_id=ANY($1::uuid[]))`, [command.userIds]);
  assert.equal(outside.rows[0].count, 0, 'Outbox contains work outside the authorized seed accounts');
  await processBatch(100);
  const result = (await pool.query(`SELECT count(*) FILTER (WHERE state IN ('PENDING','PROCESSING'))::int AS pending,
   count(*) FILTER (WHERE state='SENT')::int AS delivered FROM organization_notification_outbox`)).rows[0];
  return result;
 } finally { await close(); }
}
async function main() {
 const load=()=>{
  const db=require('/app/services/organization-service/dist/lib/db');
  return {pool:db.getPool(),close:db.closePool,processBatch:require('/app/services/organization-service/dist/services/organizationNotificationOutboxService').processOrganizationNotifications};
 };
 const result=process.argv[2]==='--check-only'?await checkRuntime(load):await drainBatch(JSON.parse(process.argv[2]),process.env,load);
 console.log('SEED_RESULT '+JSON.stringify(result));
}
if(require.main===module)main().catch(error=>{console.error('Seed outbox worker failed: '+error.message);process.exitCode=1;});
module.exports={drainBatch,checkRuntime};
