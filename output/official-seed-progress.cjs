const {createContext}=require('../scripts/system-test-data/runtime.cjs');
(async()=>{const c=await createContext(process.cwd(),{runId:process.argv[2],resume:true});try{
 const q=await c.sql('sfl_match',"SELECT (SELECT count(*) FROM matches WHERE status='FINISHED') AS finished,(SELECT count(*) FROM match_events) AS events,(SELECT count(*) FROM match_reports WHERE status='APPROVED') AS approved_reports");
 console.log(JSON.stringify(q.rows[0]));
}finally{await c.closePools();}})().catch(e=>{console.error(e.code||e.message);process.exitCode=1});
