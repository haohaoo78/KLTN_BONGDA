const path=require('node:path'),fs=require('node:fs/promises'),assert=require('node:assert/strict');
const {createContext}=require('../scripts/system-test-data/runtime.cjs');
const {buildManifest}=require('../scripts/system-test-data/manifest.cjs');
(async()=>{const c=await createContext(process.cwd(),{runId:'20261203035233710',resume:true});try{
c.manifest=buildManifest(c.root,{baseDate:c.state.baseDate});
const s=c.state,v=s.verification;
for(const key of ['initial','access','permissions','rerun','emptyBootstrap','demo','demoBrowser','fixtureMail'])assert.equal(v[key]?.passed,true,key);
assert.equal(v.access.successful,524);assert.equal(v.access.failed,0);assert.equal(v.demo.dataUnchanged,true);
for(const mode of ['on','off']){assert.equal(v.demoBrowser.modes[mode].actors.length,7);assert(v.demoBrowser.modes[mode].actors.every(a=>a.passed));}
assert.equal(v.fixtureMail.smtpEnvironmentUnchanged,true);assert.equal(v.fixtureMail.createdTransports,0);
assert.equal(s.resetSafety.mailDrained,true);assert.equal(s.resetSafety.seedModeActive,false);
const count=(await c.sql('sfl_user','SELECT count(*)::int AS count FROM users')).rows[0].count;assert.equal(count,524);
assert.equal((await c.sql('sfl_user','SELECT count(*)::int AS count FROM users WHERE id=$1',['2e15f56b-a247-4405-8def-e4cab2ee32f3'])).rows[0].count,0);
const services=['auth-service','organization-service','tournament-service','match-service','notification-service','api-gateway','web-client','postgres','redis'];
const health=[];for(const name of services){const id=(await c.docker(['compose','ps','-q',name])).trim();assert(id,name);const item=JSON.parse(await c.docker(['inspect',id],{sensitive:true}))[0];assert.equal(item.State.Running,true,name);if(item.Config.Healthcheck)assert.equal(item.State.Health?.Status,'healthy',name);health.push({service:name,running:true,health:item.State.Health?.Status??'no-healthcheck'});}
assert.equal((await fetch('http://localhost:5173/',{signal:AbortSignal.timeout(10000)})).status,200);
v.automatedTests={passed:true,tests:107,failed:0,skipped:0,scope:'13 focused source test files for reset safety, calendar dates, retired seeds, Demo gates/clocks/control, goalkeeper flags and SMTP delivery; reset safety subset (23) rechecked after frontend pause change'};
s.handoffVerification={passed:true,verifiedAt:new Date().toISOString(),accounts:count,health,frontendHttpStatus:200,extraRegistrationRemoved:true,finalUntouched:true,demoOn:true,sourceCommittedOrPushedByThisSession:false};
await c.save();await require('../scripts/system-test-data/documents.cjs').writeDocuments(c.root,c.manifest,c.state);
const docs=['OFFICIAL_DEMO_ACCOUNTS.md','OFFICIAL_DEMO_TEST_GUIDE.md','OFFICIAL_DEMO_SEED_GUIDE.md','OFFICIAL_DEMO_SEED_REPORT.md'];
for(const file of docs){const text=await fs.readFile(path.join(c.root,'docs',file),'utf8');for(const match of text.matchAll(/\]\((\.{1,2}\/[^)#]+)(?:#[^)]*)?\)/g))await fs.access(path.resolve(c.root,'docs',match[1]));}
const accounts=await fs.readFile(path.join(c.root,'docs/OFFICIAL_DEMO_ACCOUNTS.md'),'utf8');for(const a of c.manifest.accounts)assert(accounts.includes(a.email),a.key);
assert.equal(new Set(accounts.match(/sancodemo\.[a-z0-9.]+@gmail\.com/g)).size,524);
console.log(JSON.stringify({handoffReady:true,accounts:count,teams:v.initial.counts.teams,players:v.initial.counts.players,tournaments:v.initial.counts.tournaments,pending:v.initial.counts.pendingRegistrations,roster:v.initial.counts.mainRosterRows,logins:v.access.successful,permissions:v.permissions.total,rerun:true,demo:true,browser:true,fixtureMailProtected:true,sourceTests:107,healthyServices:health.length,documentationLinksValid:true}));
}finally{await c.closePools();}})().catch(e=>{console.error(e.code||e.message);process.exitCode=1});
