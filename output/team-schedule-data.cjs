const {login,api}=require('./preparation-audit.cjs');
(async()=>{const cookie=await login('captain37@sanco.test');for(const id of ['c52e31d8-9641-41af-92f1-5e8e895c40e1','dba8817f-49e9-4208-857a-c225e5e49345']){const r=await api(cookie,'/tournaments/'+id+'/fixtures/public');console.log(id,r.status,JSON.stringify(r.body.bracket));}})().catch(e=>console.error(e.message));
