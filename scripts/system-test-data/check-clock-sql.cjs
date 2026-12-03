"use strict";
// Parse the actual repository UPDATE against the existing schema, without
// executing it or changing any business record. PREPARE ends with this session.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createContext}=require('./runtime.cjs');
async function main(){
 const runId=process.argv[2];assert(/^[A-Za-z0-9._-]+$/.test(runId??''),'Existing run ID required');
 const root=path.resolve(__dirname,'../..');
 const source=fs.readFileSync(path.join(root,'services/match-service/src/repositories/matchClockRepository.ts'),'utf8');
 const sql=source.match(/const saved=await c\.query<ClockRow>\(`(UPDATE match_clock_states SET phase=[\s\S]*?)`,\[matchId,next\.phase/)[1];
 const ctx=await createContext(root,{runId,resume:true});
 try {await ctx.sql('sfl_match','PREPARE sanco_clock_sql_check AS '+sql);console.log('PASS: PostgreSQL parsed the current clock UPDATE; no UPDATE executed.');
  if(process.argv.includes('--progress'))console.log('TEST04 match status counts:',JSON.stringify((await ctx.sql('sfl_match','SELECT status,count(*)::int AS n FROM matches WHERE tournament_id=$1 GROUP BY status',[ctx.state.tournaments.TEST04.id])).rows));}
 finally {await ctx.closePools();}
}
if(require.main===module)main().catch(e=>{console.error(e.code??e.name,e.message);process.exitCode=1;});
