const fs=require('node:fs/promises'),{createContext}=require('../scripts/system-test-data/runtime.cjs');
(async()=>{const c=await createContext(process.cwd(),{runId:'20261203035233710',resume:true});try{
 const key='t01.player08',out={key};for(const p of ['/player-requests/my','/player-leave-requests/my','/tournament-invitations/my','/tournament-invitations/withdrawal-requests/my'])out[p]=await c.api(key,'GET',p);
 await fs.writeFile('output/player-requests-audit.json',JSON.stringify(out,null,2));
 console.log(JSON.stringify({key,invitations:out['/tournament-invitations/my'].invitations.map(i=>({id:i.id,status:i.status,canWithdraw:i.can_request_withdrawal})),joinRequests:out['/player-requests/my'].requests.length,leaveRequests:out['/player-leave-requests/my'].requests.length,withdrawalRequests:out['/tournament-invitations/withdrawal-requests/my'].withdrawalRequests.length}));
}finally{await c.closePools()}})().catch(e=>{console.error(e.message);process.exitCode=1});
