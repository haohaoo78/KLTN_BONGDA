const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const dir='output/administration-followup',files=fs.readdirSync('services/match-service/tests').filter(p=>p.endsWith('.test.cjs')).map(p=>path.join('services/match-service/tests',p));
const file=fs.openSync(dir+'/full-match-tests.log','w'),db='postgresql://unused@127.0.0.1:1/admin_unit';
const r=spawnSync(process.execPath,['--test',...files],{windowsHide:true,env:{...process.env,DATABASE_URL:db,SCHEDULING_DATABASE_URL:db,DISCIPLINE_DATABASE_URL:db},stdio:['ignore',file,file]});fs.closeSync(file);
const log=fs.readFileSync(dir+'/full-match-tests.log','utf8');console.log(log.split('\n').filter(l=>/^not ok|^# (tests|pass|fail|skipped|duration)/.test(l)).join('\n'));process.exitCode=r.status??1;
