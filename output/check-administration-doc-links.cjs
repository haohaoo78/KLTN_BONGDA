const fs=require('node:fs'),path=require('node:path');
const text=fs.readFileSync('docs/MATCH_ADMINISTRATION_DISCIPLINE_E2E_REPORT.md','utf8');
const targets=[...text.matchAll(/\]\(([^)]+)\)/g)].map(m=>m[1].split('#')[0]).filter(p=>p&&!p.includes('://'));
const missing=[...new Set(targets.filter(p=>!fs.existsSync(path.resolve('docs',decodeURIComponent(p)))))];
console.log(JSON.stringify({lines:text.split('\n').length,localLinks:targets.length,missingLinks:missing}));process.exitCode=missing.length?1:0;
