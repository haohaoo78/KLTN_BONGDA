const fs=require('node:fs'),{spawnSync}=require('node:child_process');
fs.mkdirSync('output/administration-audit',{recursive:true});
const args=process.argv.slice(2),log=fs.openSync('output/administration-audit/unit-tests.log','w');
const result=spawnSync(process.execPath,['--test',...args],{env:{...process.env,DATABASE_URL:'postgresql://unused@127.0.0.1:1/admin_unit',SCHEDULING_DATABASE_URL:'postgresql://unused@127.0.0.1:1/admin_unit',DISCIPLINE_DATABASE_URL:'postgresql://unused@127.0.0.1:1/admin_unit'},stdio:['ignore',log,log],windowsHide:true});
fs.closeSync(log);const text=fs.readFileSync('output/administration-audit/unit-tests.log','utf8');console.log(text.slice(-2400));process.exitCode=result.status??1;
