const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../../..');
const matchSource=fs.readFileSync(path.join(root,'services/match-service/src/index.ts'),'utf8');
const gatewaySource=fs.readFileSync(path.join(root,'apps/api-gateway/src/index.ts'),'utf8');
const expression=matchSource.match(/const isDisciplineRoute\s*=([\s\S]*?);/)[1];
const dispatch=new Function('req',`return (${expression});`);
test('match dispatcher forwards existing complaint appeal list and review routes to discipline middleware',()=>{
 for(const url of ['/tournaments/t/complaint-appeals','/complaint-appeals/a/review','/complaints/c/appeals','/tournaments/t/complaints','/cards','/players/p/tournaments/t/suspension'])assert.equal(dispatch({path:url}),true,url);
 for(const url of ['/matches/m','/tournaments/t/fixtures','/tournaments/t/complaint-appeals-other','/complaint-appeals-other'])assert.equal(dispatch({path:url}),false,url);
});
test('gateway sends both tournament appeal lists and appeal review to the existing Match service',()=>{
 const ts=require('typescript');
 const start=gatewaySource.indexOf('function pathOf('),end=gatewaySource.indexOf('\n}',gatewaySource.indexOf('function resolveTarget('))+2;
 const source=gatewaySource.slice(start,end)+'\nexports.target=resolveTarget;';
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}},config={matchServiceUrl:'match',authServiceUrl:'auth',tournamentServiceUrl:'tournament',organizationServiceUrl:'organization'};
 new Function('config','exports',js)(config,mod.exports);
 for(const url of ['/api/tournaments/t/complaint-appeals?status=PENDING','/api/complaint-appeals/a/review','/api/complaints/c/appeals'])assert.equal(mod.exports.target({url}),'match',url);
 assert.equal(mod.exports.target({url:'/api/tournaments/t'}),'tournament');assert.equal(mod.exports.target({url:'/api/auth/login'}),'auth');
});
