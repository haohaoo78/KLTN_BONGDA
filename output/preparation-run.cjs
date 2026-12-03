const fs=require('node:fs'),path=require('node:path'),{browser,pause}=require('./preparation-browser.cjs'),{dir}=require('./preparation-audit.cjs');
const d=require('./preparation-audit/inventory.json');
const id=process.env.QA_MATCH||'4c8b6c8-9f01-42eb-a922-5aa72b5f1bd';
async function main(){const b=await browser();try{
 const m=d.matches.find(m=>m.id===(process.env.QA_MATCH||'4c8b6c8-9f01-42eb-a922-5aa72b5f1bd'))||d.matches.find(m=>m.id==='4c8b6c8-9f01-42eb-a922-5aa72b5f1bd');
 if(!m)throw Error('Select QA_MATCH from existing inventory');
 const s=d.schedules.find(s=>s.match_id===m.id),t=d.tournaments.find(t=>t.id===m.tournament_id);
 const email=id=>d.users.find(u=>u.id===id)?.email;
 const ref=await b.page(email(s.slots.find(s=>s.position==='REFEREE').refereeId),`/referee/matches/${m.id}/operation`);
 await ref.wait(`document.querySelector('.rf-stages')`);
 await ref.screenshot('initial-referee');
 const context=await ref.request(`/matches/${m.id}/referee-context`);
 fs.writeFileSync(path.join(dir,'initial-context.json'),JSON.stringify(context,null,2));
 console.log(JSON.stringify({match:m.id,contextStatus:context.status,text:await ref.evaluate('document.body.innerText'),buttons:await ref.evaluate(`[...document.querySelectorAll('button')].map(b=>({text:b.textContent.trim(),disabled:b.disabled}))`)}));
 }finally{b.close()}}
main().catch(e=>{console.error(e.message);process.exitCode=1});
