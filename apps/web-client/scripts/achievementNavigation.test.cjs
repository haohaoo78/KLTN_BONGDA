const{test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
function load(file,imports=require){const m={exports:{}};const code=ts.transpileModule(fs.readFileSync(path.join(__dirname,'../src/components',file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;new Function('require','module','exports',code)(imports,m,m.exports);return m.exports}
const link=load('ProfileLink.tsx');
test('profile links preserve the actor page and tournament context and have shareable URLs',()=>{const previous=global.window;global.window={location:{href:'http://localhost/team?section=myTeamMatches&manageTournament=t'}};try{const url=new URL(link.profileHref('players','player-id','achievements'),'http://localhost');assert.equal(url.pathname,'/team');assert.equal(url.searchParams.get('section'),'myTeamMatches');assert.equal(url.searchParams.get('manageTournament'),'t');assert.equal(url.searchParams.get('profileId'),'player-id');assert.equal(url.searchParams.get('profileTab'),'achievements')}finally{global.window=previous}});
test('profile links stop parent match selection, preserve modified clicks, and dispatch only plain clicks',()=>{const previous=global.window;let dispatched=0,prevented=0,stopped=0;global.window={location:{href:'http://localhost/'},dispatchEvent:event=>{assert.equal(event.detail.id,'p');dispatched++}};try{const node=link.ProfileLink({kind:'players',id:'p',children:'Name'});node.props.onClick({button:0,ctrlKey:true,stopPropagation(){stopped++},preventDefault(){prevented++}});assert.equal(dispatched,0);assert.equal(prevented,0);node.props.onClick({button:0,stopPropagation(){stopped++},preventDefault(){prevented++}});assert.equal(dispatched,1);assert.equal(prevented,1);assert.equal(stopped,2)}finally{global.window=previous}});
test('unknown team slots never produce fake profile links',()=>{const html=renderToStaticMarkup(React.createElement(link.ProfileLink,{kind:'teams',id:null},'Chờ xác định'));assert.equal(html,'Chờ xác định')});
test('shared captain/player schedule has team profile links and a separate match detail button',()=>{
  const {ScheduleMatchRow}=load('ScheduleMatchRow.tsx',name=>name.endsWith('.css')?{}:name==='./ProfileLink'?link:require(name));
  const html=renderToStaticMarkup(React.createElement(ScheduleMatchRow,{
    match:{id:'m',homeTeamId:'a',awayTeamId:'b',status:'SCHEDULED'},
    round:'Chung kết',teamNames:new Map([['a','Đội A'],['b','Đội B']]),teamLogos:new Map(),
    score:null,onOpenMatch(){},state:'',actions:'',
  }));
  assert.match(html,/profileId=a/);
  assert.match(html,/profileId=b/);
  assert.doesNotMatch(html,/<button[^>]*>[^]*?<a[^]*?<\/button>/);
  assert.match(html,/aria-label="Chi tiết Đội A gặp Đội B"/);
});
