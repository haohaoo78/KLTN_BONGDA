"use strict";
// Capture existing development container environments before Compose recreation.
// Secret values only enter an ignored private file, never console output.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..'),docker=process.env.DOCKER_BINARY||'docker';
const run=args=>execFileSync(docker,args,{cwd:root,encoding:'utf8',windowsHide:true,maxBuffer:16*1024*1024});
function bootstrap(){
 const allowed=['auth-service','organization-service','tournament-service','match-service','notification-service','api-gateway','web-client'];
 const ids=run(['ps','-a','--filter','label=com.docker.compose.project=student-football-league','--format','{{.ID}}']).trim().split(/\s+/).filter(Boolean),services={};
 for(const id of ids){const item=JSON.parse(run(['inspect',id]))[0],labels=item.Config.Labels??{},name=labels['com.docker.compose.service'];if(!allowed.includes(name))continue;
  if(services[name])throw Error('Multiple containers for '+name);
  if(path.resolve(labels['com.docker.compose.project.working_dir']??'').toLowerCase()!==root.toLowerCase())throw Error('Existing Compose project belongs to another directory');
  const environment=Object.fromEntries(item.Config.Env.map(v=>{const i=v.indexOf('=');return[v.slice(0,i),v.slice(i+1)];}));
  if(environment.NODE_ENV==='production')throw Error('Official demo setup refuses production containers');
  if(name==='auth-service'&&environment.CLIENT_URL&&!['localhost','127.0.0.1','[::1]'].includes(new URL(environment.CLIENT_URL).hostname))throw Error('Official demo setup refuses a public application URL');
  services[name]=environment;
 }
 if(!Object.keys(services).length){console.log('BOOTSTRAP_CONFIG NONE');return;}
 const folder=path.join(root,'.local-legacy-config/system-test-data/bootstrap-'+new Date().toISOString().replace(/[-:.TZ]/g,''));fs.mkdirSync(folder,{recursive:true,mode:0o700});
 const file=path.join(folder,'compose.current-env.private.yml');let text='# PRIVATE: preserved runtime settings, do not commit.\nservices:\n';for(const [name,environment]of Object.entries(services))text+=`  ${name}:\n    environment: !override ${JSON.stringify(environment)}\n`;
 fs.writeFileSync(file,text,{mode:0o600});console.log('BOOTSTRAP_CONFIG '+path.relative(root,file));
}
try{bootstrap();}catch(error){console.error('Bootstrap inspection failed: '+error.message.split('\n')[0]);process.exitCode=1;}
