const {createContext}=require('../scripts/system-test-data/runtime.cjs');
(async()=>{const c=await createContext(process.cwd(),{runId:'20261203035233710',resume:true});try{
const tid=c.state.tournaments.TEST04.id;
const [pub,managed,work]=await Promise.all([c.api(null,'GET',`/tournaments/${tid}/fixtures/public`),c.api('btc','GET',`/tournaments/${tid}/fixtures/manage`),c.api('btc','GET',`/tournaments/${tid}/operations/manage`)]);
console.log(JSON.stringify({tournamentId:tid,publicBronze:pub.bracket?.filter(b=>b.slotType==='THIRD_PLACE'),managedBronze:managed.bracket?.filter(b=>b.slotType==='THIRD_PLACE'),workspaceBronze:work.matches?.filter(m=>m.slotType==='THIRD_PLACE'),champion:work.championTeamId}));
}finally{await c.closePools();}})().catch(e=>{console.error(e.message);process.exitCode=1});
