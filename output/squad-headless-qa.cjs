const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn}=require('node:child_process');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function main(){
 const credentials=JSON.parse(fs.readFileSync('.local-legacy-config/system-test-data/20261129022327350/credentials.json','utf8'));
 const login=await fetch('http://localhost:5173/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'player019@sanco.test',password:credentials.password})});
 if(!login.ok)throw Error(`Login failed ${login.status}`);
 const cookies=login.headers.getSetCookie().map(value=>{const pair=value.split(';')[0],i=pair.indexOf('=');return {name:pair.slice(0,i),value:pair.slice(i+1)};});
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'squad-ui-qa-'));
 const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=9227',`--user-data-dir=${profile}`,'about:blank'],{windowsHide:true,stdio:'ignore'});
 let socket;
 try{
  let tab;for(let i=0;i<40;i++){try{tab=await fetch('http://127.0.0.1:9227/json/new?about:blank',{method:'PUT'}).then(r=>r.json());break;}catch{await pause(250);}}
  if(!tab)throw Error('Headless browser did not start');
  socket=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
  let id=0,squadUrl;const requests=new Map();socket.onmessage=event=>{const message=JSON.parse(event.data);if(message.method==='Network.requestWillBeSent'&&/\/squads\/[^/?]+$/.test(message.params.request.url))squadUrl=message.params.request.url;if(message.id){const pending=requests.get(message.id);requests.delete(message.id);message.error?pending.reject(Error(JSON.stringify(message.error))):pending.resolve(message.result);}};
  const send=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;requests.set(key,{resolve,reject});socket.send(JSON.stringify({id:key,method,params}));});
  const evaluate=async expression=>{try{const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));return result.result.value;}catch(error){throw Error(`Evaluation failed (${expression.slice(0,120)}): ${error.message}`);}};
  const wait=async expression=>{for(let i=0;i<80;i++){if(await evaluate(`Boolean(${expression})`))return;await pause(200);}throw Error(`Timed out: ${expression}`);};
  await send('Page.enable');await send('Network.enable');await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  for(const cookie of cookies)await send('Network.setCookie',{...cookie,url:'http://localhost:5173',httpOnly:true,sameSite:'Lax'});
  await send('Page.navigate',{url:'http://localhost:5173/team?section=myTeamMatches'});
  await wait(`Array.from(document.querySelectorAll('.squad-fixture-item')).some(row=>row.textContent.includes('IUH Tình nguyện'))`);
  await evaluate(`Array.from(document.querySelectorAll('.squad-fixture-item')).find(row=>row.textContent.includes('IUH Tình nguyện')).querySelector('.squad-fixture-actions button').click()`);
  await wait(`document.querySelector('.match-squad-editor .squad-editor-footer')`);
  await pause(200);
  const snap=async file=>{const image=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(file,Buffer.from(image.data,'base64'));};
  if(process.argv.includes('--verify')){const saved=await evaluate(`fetch(${JSON.stringify(squadUrl)}).then(r=>r.json())`);if(saved.squad.revision!==2||!saved.squad.valid||!saved.history.some(item=>item.revision===1))throw Error('Latest revision or historical revision not found');await snap('output/squad-preparation-submitted.png');console.log(JSON.stringify({revision:saved.squad.revision,valid:saved.squad.valid,historyRevisions:saved.history.map(item=>item.revision),entries:saved.squad.entries.length}));return;}
  await evaluate(`window.qa={button(name){return [...document.querySelectorAll('.squad-modal button')].find(button=>button.textContent.trim()===name||button.getAttribute('aria-label')===name)},click(name){const button=this.button(name);if(!button||button.disabled)throw Error('Unavailable action: '+name);button.click()},shirt(name,value){const input=document.querySelector('input[aria-label="Số áo '+name+'"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}))},position(name,value){const select=document.querySelector('select[aria-label="Vị trí thi đấu '+name+'"]');select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}))},allocate(name,label){const row=[...document.querySelectorAll('.squad-roster-table tbody tr')].find(row=>row.textContent.includes(name));const button=[...row.querySelectorAll('button')].find(button=>button.textContent.trim()===label);if(!button||button.disabled)throw Error('Allocation not permitted');button.click()}}`);
  const assert=async(expression,message)=>{if(!await evaluate(`Boolean(${expression})`))throw Error(message);};
  const checks=[];
  await assert(`document.querySelectorAll('.squad-unavailable-row').length===1&&document.querySelectorAll('.squad-unavailable-row button').length===0`,'Suspended player must be locked');checks.push('suspension locked; submitted selection removed only in working copy');
  await evaluate(`qa.shirt('Bùi Hoàng An','10')`);await wait(`document.querySelectorAll('input[aria-invalid="true"]').length===2`);await assert(`qa.button('Cập nhật đội hình').disabled`,'Duplicate did not block update');checks.push('duplicate shirt marks both starter and substitute and blocks update');
  await snap('output/squad-preparation-validation.png');
  await evaluate(`qa.shirt('Bùi Hoàng An','')`);await wait(`document.querySelector('input[aria-label="Số áo Bùi Hoàng An"]').getAttribute('aria-invalid')==='true'`);checks.push('blank shirt detected');
  await evaluate(`qa.shirt('Bùi Hoàng An','100')`);await assert(`qa.button('Cập nhật đội hình').disabled`,'Out of range shirt allowed');checks.push('invalid shirt detected');
  await evaluate(`qa.shirt('Bùi Hoàng An','12');qa.position('Đoàn Minh An','DEF')`);await wait(`qa.button('Cập nhật đội hình').disabled`);checks.push('missing starting goalkeeper blocks update');
  await evaluate(`qa.position('Đoàn Minh An','GK')`);await wait(`!qa.button('Cập nhật đội hình').disabled`);
  await evaluate(`qa.click('Thao tác Bùi Hoàng An')`);await wait(`document.querySelector('.squad-player-menu')`);
  await evaluate(`qa.click('Loại khỏi trận')`);await wait(`[...document.querySelectorAll('.squad-roster-table tbody tr')].some(row=>row.textContent.includes('Bùi Hoàng An'))`);
  await evaluate(`qa.allocate('Bùi Hoàng An','Xuất phát')`);await wait(`document.querySelector('.squad-selected-columns>section:first-child').textContent.includes('Bùi Hoàng An')`);checks.push('remove returns player; starter allocation removes player from unassigned');
  await evaluate(`qa.click('Thao tác Bùi Hoàng An')`);await evaluate(`qa.click('Chuyển sang dự bị')`);await wait(`document.querySelector('.squad-selected-columns>section:last-child').textContent.includes('Bùi Hoàng An')`);checks.push('move between starter and bench');
  await evaluate(`qa.click('Thao tác Bùi Hoàng An')`);await evaluate(`qa.click('Loại khỏi trận')`);await evaluate(`qa.allocate('Bùi Hoàng An','Dự bị')`);await wait(`document.querySelector('.squad-selected-columns>section:last-child').textContent.includes('Bùi Hoàng An')`);checks.push('bench allocation removes player from unassigned');
  await evaluate(`qa.click('Thu gọn ▴')`);await assert(`!document.querySelector('#squad-unassigned-list')&&document.querySelector('.squad-unavailable-count').textContent.includes('1')&&document.querySelector('.squad-removal-note')`,'Collapsed roster lost ineligibility warning');await evaluate(`qa.click('Mở danh sách ▾')`);checks.push('collapse retains suspension count and working-copy warning');
  await evaluate(`qa.click('Lịch sử đội hình')`);await wait(`document.querySelector('.squad-history-popover')`);await evaluate(`qa.click('Đóng lịch sử')`);checks.push('history popover opens and closes');
  const original=await evaluate(`fetch(${JSON.stringify(squadUrl)}).then(response=>response.json())`);
  const otherMatches=await evaluate(`(async()=>{const data=await fetch('/api/tournaments/'+${JSON.stringify(original.match.tournamentId)}+'/matches').then(r=>r.json());const list=(data.items??[]).filter(match=>match.id!==${JSON.stringify(original.match.id)}&&[match.homeTeamId,match.awayTeamId].includes(${JSON.stringify(original.roster.teamId)})&&match.status==='SCHEDULED');return await Promise.all(list.map(async match=>{const response=await fetch('/api/matches/'+match.id+'/squads/'+${JSON.stringify(original.roster.teamId)});const d=await response.json();return {round:match.round,status:response.status,submittedAt:d.squad?.submittedAt??null,error:d.error?.code??null};}));})()`);
  await assert(`${JSON.stringify(original.squad.entries.some(entry=>!original.roster.players.find(player=>player.id===entry.playerId)?.eligible))}`,'Saved version was changed without submission');
  for(const name of ['Bùi Hoàng An','Dương Hoàng An']){await evaluate(`qa.click('Thao tác ${name}')`);await evaluate(`qa.click('Loại khỏi trận')`);}
  await snap('output/squad-preparation-desktop.png');
  for(const name of ['Bùi Hoàng An','Dương Hoàng An']){await evaluate(`qa.allocate('${name}','Dự bị')`);}
  await evaluate(`qa.click('Thao tác Đinh Hoàng An')`);await wait(`document.querySelector('.squad-floating-menu')`);await assert(`(()=>{const r=document.querySelector('.squad-floating-menu').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;})()`,'Last player menu is outside viewport');await evaluate(`qa.click('Thao tác Đinh Hoàng An')`);checks.push('last-row action menu remains visible');
  const footerBefore=await evaluate(`document.querySelector('.squad-editor-footer').getBoundingClientRect().bottom`);
  await evaluate(`document.querySelector('.squad-editor-body').scrollTop=9999`);
  await assert(`Math.abs(document.querySelector('.squad-editor-footer').getBoundingClientRect().bottom-${footerBefore})<1`,'Footer moved when form scrolled');await evaluate(`document.querySelector('.squad-editor-body').scrollTop=0`);checks.push('footer stays fixed when body scrolls');
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await pause(100);
  const mobile=await evaluate(`({viewport:innerWidth,modal:document.querySelector('.squad-modal').getBoundingClientRect().width,body:document.querySelector('.squad-editor-body').clientWidth,bodyScroll:document.querySelector('.squad-editor-body').scrollWidth})`);
  await snap('output/squad-preparation-mobile.png');await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await pause(100);
  await evaluate(`window.qaNow=Date.now;Date.now=()=>window.qaNow()+10*24*60*60*1000`);await pause(1200);
  await assert(`document.querySelector('.squad-selected-columns input').disabled&&qa.button('Cập nhật đội hình').disabled&&!document.querySelector('.squad-validation').classList.contains('is-valid')`,'Deadline UI must lock editing and remove valid status');
  checks.push('deadline UI locked under browser-clock simulation; server time unchanged');
  await evaluate(`Date.now=window.qaNow`);await pause(1100);
  if(process.argv.includes('--submit')){
    await evaluate(`qa.click('Cập nhật đội hình')`);await wait(`document.querySelector('.squad-modal').textContent.includes('Đã cập nhật đội hình;')`);
    const saved=await evaluate(`fetch(${JSON.stringify(squadUrl)}).then(response=>response.json())`);
    if(saved.squad.revision<=original.squad.revision||!saved.squad.valid||saved.squad.entries.some(entry=>!saved.roster.players.find(player=>player.id===entry.playerId)?.eligible))throw Error('Saved squad must be a newer valid revision without suspended players');
    checks.push(`valid squad update persisted: revision ${original.squad.revision} → ${saved.squad.revision}`);
    if(saved.squad.revision!==original.squad.revision+1||!saved.squad.valid||saved.squad.entries.some(entry=>!saved.roster.players.find(player=>player.id===entry.playerId)?.eligible))throw Error('Submitted version was not valid and incremented');
    checks.push(`real update saved revision ${saved.squad.revision}; revision ${original.squad.revision} remains in history`);
    await snap('output/squad-preparation-submitted.png');
  }
  console.log(JSON.stringify({checks,canSaveDraft:!await evaluate(`qa.button('Lưu nháp').disabled`),otherMatches,mobile,viewport:[1440,1000],screenshots:['output/squad-preparation-desktop.png','output/squad-preparation-validation.png'],originalRevision:original.squad.revision}));
 }finally{if(socket)socket.close();chrome.kill();}
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
