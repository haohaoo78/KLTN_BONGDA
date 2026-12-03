const fs=require('node:fs');
const file='apps/web-client/src/components/Step7MatchAdministrationWorkspace.tsx';
let source=fs.readFileSync(file,'utf8');
const replace=(start,end,value)=>{const a=source.indexOf(start),b=source.indexOf(end,a);if(a<0||b<0)throw Error('Missing boundary');source=source.slice(0,a)+value+source.slice(b)};
replace('  const filteredHistory = useMemo(', '  function showMetric(', '');
replace('      {workspaceTab === "cases" && data ? (','      {workspaceTab === "reports" ||',`      {workspaceTab === "cases" && data ? renderDossiers(false) : null}

`);
replace('      {workspaceTab === "history" && data ? (','      {data && selected ? (',`      {workspaceTab === "history" && data ? renderDossiers(true) : null}

`);
source=source.replaceAll('value: caseRows.length,','value: dossierQueue.length,').replace('id === "cases" ? caseRows.length','id === "cases" ? dossierQueue.length').replace('id === "history" ? data?.administrativeHistory.length ?? 0','id === "history" ? dossierHistory.length');
fs.writeFileSync(file,source);
