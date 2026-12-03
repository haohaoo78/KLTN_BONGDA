const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawn}=require('node:child_process');
const {login,dir}=require('./preparation-audit.cjs');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function browser(baseUrl='http://localhost:5173'){
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'preparation-audit-'));
 const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=9228',`--user-data-dir=${profile}`,'about:blank'],{windowsHide:true,stdio:'ignore'});
 for(let i=0;i<60;i++){try{await fetch('http://127.0.0.1:9228/json/version');break}catch{await pause(200)}}
 const sockets=[];
 let info;for(let i=0;i<80;i++){try{info=await fetch('http://127.0.0.1:9228/json/version').then(r=>r.json());break}catch{await pause(200)}}
 const control=new WebSocket(info.webSocketDebuggerUrl);sockets.push(control);await new Promise((r,j)=>{control.onopen=r;control.onerror=j});let controlId=0;const cp=new Map();control.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=cp.get(m.id);cp.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result)}};
 const command=(method,params={})=>new Promise((resolve,reject)=>{const id=++controlId;cp.set(id,{resolve,reject});control.send(JSON.stringify({id,method,params}))});
 async function page(email,url){
  const cookie=email?await login(email):'',ctx=await command('Target.createBrowserContext'),target=await command('Target.createTarget',{url:'about:blank',browserContextId:ctx.browserContextId});
  const tabs=await fetch('http://127.0.0.1:9228/json/list').then(r=>r.json()),tab=tabs.find(t=>t.id===target.targetId);
  const ws=new WebSocket(tab.webSocketDebuggerUrl);sockets.push(ws);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});let sequence=0;const pending=new Map(),events=[];
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result)}else if(m.method==='Network.responseReceived'&&m.params.response.url.includes('/api/'))events.push({url:m.params.response.url,status:m.params.response.status})};
  const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
  const evaluate=async(expression)=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
  const wait=async(expression)=>{for(let i=0;i<100;i++){if(await evaluate(`Boolean(${expression})`))return;await pause(150)}throw Error('Timed out: '+expression)};
  await send('Page.enable');await send('Network.enable');await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1100,deviceScaleFactor:1,mobile:false});
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`window.qaResponses=[];const originalFetch=window.fetch;window.fetch=async(...args)=>{const r=await originalFetch(...args);if(!r.ok)r.clone().text().then(body=>window.qaResponses.push({url:String(args[0]),status:r.status,body}));return r}`});
  // Each page uses a separate browser context so actors keep independent sessions.
  for(const part of cookie.split('; ').filter(Boolean)){const i=part.indexOf('=');await send('Network.setCookie',{name:part.slice(0,i),value:part.slice(i+1),url:baseUrl,httpOnly:true,sameSite:'Lax'})}
  async function nav(url){await send('Page.navigate',{url:baseUrl+url});await wait(`document.readyState==='complete'`);await pause(900)}
  // Reinstall this actor's cookie before any operation: CDP tabs share the default context.
  async function activate(){for(const part of cookie.split('; ').filter(Boolean)){const i=part.indexOf('=');await send('Network.setCookie',{name:part.slice(0,i),value:part.slice(i+1),url:baseUrl,httpOnly:true,sameSite:'Lax'})}}
  async function click(text,index=0){await activate();await wait(`(()=>{const b=[...document.querySelectorAll('button')].filter(b=>b.textContent.trim()===${JSON.stringify(text)})[${index}];return b&&!b.disabled})()`);await evaluate(`(()=>{const b=[...document.querySelectorAll('button')].filter(b=>b.textContent.trim()===${JSON.stringify(text)})[${index}];if(!b||b.disabled)throw Error('Unavailable button '+${JSON.stringify(text)});b.click()})()`);await pause(600)}
  async function screenshot(name){await pause(250);const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(dir,name+'.png'),Buffer.from(r.data,'base64'));fs.writeFileSync(path.join(dir,name+'.txt'),await evaluate('document.body.innerText'))}
  async function request(url,method='GET',body){await activate();return evaluate(`fetch('/api'+${JSON.stringify(url)},{method:${JSON.stringify(method)},headers:{'content-type':'application/json'},${body===undefined?'':`body:JSON.stringify(${JSON.stringify(body)}),`}}).then(async r=>({status:r.status,body:await r.json()}))`)}
  await nav(url);return {evaluate,wait,click,nav,screenshot,request,activate,events,email,send};
 }
 return {page,close(){for(const s of sockets)s.close();chrome.kill()}};
}
module.exports={browser,pause};

