const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),React=require('react');
const source=fs.readFileSync(path.join(__dirname,'../src/components/MatchAdministrationWorkspace.tsx'),'utf8');
function nodes(tree){const all=[];function visit(node){if(Array.isArray(node)){node.forEach(visit);return;}if(!node||typeof node!=='object')return;all.push(node);visit(node.props?.children);}visit(tree);return all;}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function harness(){
 const original=Object.fromEntries(['useState','useEffect','useCallback','useMemo','useRef'].map(k=>[k,React[k]])),slots=[];let cursor=0,effects=[];
 const same=(a,b)=>a&&b&&a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
 React.useState=initial=>{const i=cursor++;if(!slots[i])slots[i]={value:typeof initial==='function'?initial():initial};return [slots[i].value,value=>{slots[i].value=typeof value==='function'?value(slots[i].value):value;}];};
 React.useRef=initial=>{const i=cursor++;if(!slots[i])slots[i]={current:initial};return slots[i];};
 React.useMemo=(callback,deps)=>{const i=cursor++;if(!slots[i]||!same(slots[i].deps,deps))slots[i]={value:callback(),deps};return slots[i].value;};
 React.useCallback=(callback,deps)=>React.useMemo(()=>callback,deps);
 React.useEffect=(effect,deps)=>{const i=cursor++;if(!slots[i]||!same(slots[i].deps,deps)){const old=slots[i];slots[i]={deps};effects.push(()=>{old?.cleanup?.();slots[i].cleanup=effect();});}};
 const prevWindow=global.window;global.window={setInterval:()=>1,clearInterval(){},addEventListener(){},removeEventListener(){}};
 const matches=[{id:'m1',status:'IN_PROGRESS',resultStatus:null,homeTeamId:'h',awayTeamId:'a',homeTeam:{name:'Home'},awayTeam:{name:'Away'},crew:[]}];
 let detail={match:{id:'m1'},administration:{cases:[],decisions:[],revision:0,clockVersion:1,actions:['DISMISS'],policyMissing:{},synchronization:{pending:[]}},teams:{home:{name:'Home'},away:{name:'Away'}},clock:{phase:'FIRST_HALF'},events:[],lineups:[],report:null};
 const calls=[],pending=[];let defer=false;
 const api={getTournamentOperationsWorkspace:async()=>({matches:[...matches],governance:{status:'IN_PROGRESS',values:{}},stats:{},synchronization:{}}),getMatchAdministrationWorkspace:async id=>{calls.push(id);if(defer)return new Promise(resolve=>pending.push({id,resolve}));return structuredClone({...detail,match:{id}});},createMatchAdministrativeCase:async()=>{detail.administration.cases=[{id:'case1',kind:'OTHER',description:'Test incident',version:1,created_at:new Date().toISOString(),resolved_at:null}];return {case:detail.administration.cases[0]};}};
 const mod={exports:{}};const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 new Function('require','module','exports',compiled)(name=>name==='react'?React:name==='react/jsx-runtime'?require(name):name.includes('api/competition')?api:name.includes('DialogProvider')?{useDialog:()=>({confirm:async()=>true})}:name.includes('useMatchFeedInvalidation')?{useMatchFeedInvalidation(){}}:name.includes('api/client')?{NOTIFICATION_REALTIME_EVENT:'test-notify'}:new Proxy({},{get:(_,key)=>()=>null}),mod,mod.exports);
 const props={tournamentId:'t',tournamentName:'Test',tournaments:[],teamNames:new Map(),onNotice(){},onTournamentStart:async()=>{}};
 const render=()=>{cursor=0;effects=[];const tree=mod.exports.MatchAdministrationWorkspace(props);effects.forEach(e=>e());return tree;};
 return {render,calls,pending,api,setDefer:value=>defer=value,matches,load:async()=>{render();await settle();render();await settle();return render();},close:()=>{slots.forEach(s=>s?.cleanup?.());Object.assign(React,original);global.window=prevWindow;}};
}
test('creating an incident refreshes details even when match/result status is unchanged; backend DISMISS remains reachable',async()=>{
 const h=harness();try{let tree=await h.load();nodes(tree).find(n=>n.type==='button'&&n.props.children==='Sự cố & quyết định').props.onClick();tree=h.render();
 nodes(tree).find(n=>n.type==='textarea'&&n.props.placeholder).props.onChange({target:{value:'Valid incident description'}});tree=h.render();await nodes(tree).find(n=>n.type==='button'&&n.props.children==='Lưu hồ sơ sự cố').props.onClick();await settle();h.render();await settle();tree=h.render();tree=h.render();
 assert(h.calls.length>=2,'Details must reload after successful mutation without a match status change');
 assert(nodes(tree).some(n=>n.type==='option'&&n.props.value==='DISMISS'),'Close-case workflow must be available from the backend action list');
 assert(nodes(tree).some(n=>n.type==='small'&&n.props.children==='Test incident'));
 }finally{h.close();}
});
test('refreshing unchanged case data preserves an in-progress decision draft',async()=>{
 const h=harness();try{h.api.createMatchAdministrativeCase();let tree=await h.load();h.render();nodes(tree).find(n=>n.type==='button'&&n.props.children==='Sự cố & quyết định').props.onClick();tree=h.render();
 const area=nodes(tree).filter(n=>n.type==='textarea').find(n=>n.props.maxLength===4000&&n.props.rows===2&&n.props.onChange.toString().includes('setBasis'));
 assert(area);area.props.onChange({target:{value:'Published regulation basis'}});tree=h.render();
 await nodes(tree).find(n=>n.type==='button'&&n.props.children==='Tải lại').props.onClick();await settle();h.render();await settle();tree=h.render();
 assert(nodes(tree).some(n=>n.type==='textarea'&&n.props.value==='Published regulation basis'),'Polling must not erase the decision basis');
 }finally{h.close();}
});
