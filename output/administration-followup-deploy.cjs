const cp=require('node:child_process');
const docker='C:/Users/win/AppData/Local/Programs/DockerDesktop/resources/bin/docker.exe';
const run=args=>cp.execFileSync(docker,args,{stdio:'inherit',windowsHide:true});
const mode=process.argv[2];
if(mode==='build'){run(['compose','--profile','apps','config','--quiet']);run(['compose','--profile','apps','build','match-service','web-client']);}
else if(mode==='migrate'){
 const code=`(async()=>{const root='./services/match-service/dist/db/';for(const [module,method]of [['complaintSupplementMigration','applyComplaintSupplementMigration'],['disciplineIncidentSourceMigration','applyDisciplineIncidentSourceMigration'],['complaintAppealFinalizationMigration','applyComplaintAppealFinalizationMigration']])await require(root+module)[method](process.env.DISCIPLINE_DATABASE_URL);for(const [module,method]of [['matchCaseSupplementMigration','applyMatchCaseSupplementMigration'],['matchCorrectionProposalMigration','applyMatchCorrectionProposalMigration'],['matchCorrectionDeliveryMigration','applyMatchCorrectionDeliveryMigration']])await require(root+module)[method](process.env.DATABASE_URL);console.log('Applied additive Discipline 2003/2004/2005 and Match 2006/2007/2008');})().catch(e=>{console.error('Migration failed:',e.code||'UNEXPECTED_ERROR');process.exitCode=1;});`;
 run(['compose','--profile','apps','run','--rm','--no-deps','match-migrate','node','-e',code]);
}else if(mode==='up')run(['compose','--profile','apps','up','-d','--no-deps','match-service','web-client']);
else throw Error('Expected build, migrate or up; no seed/reset operation is available');
