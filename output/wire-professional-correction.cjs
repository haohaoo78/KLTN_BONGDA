const fs=require('node:fs');
const path='apps/web-client/src/components/referee/RefereeOperationPage.tsx';let s=fs.readFileSync(path,'utf8');
function replace(from,to){if(!s.includes(from))throw Error('Anchor missing: '+from.slice(0,80));s=s.replace(from,to);}
replace('{...scoreInput(),reason:reason.trim()}','{...scoreInput(),eventChanges:professionalEvents,lineupChanges:professionalLineups,reason:reason.trim()}');
replace('setNotice("Đã gửi yêu cầu đính chính cho BTC.");setDirty(false);','setNotice("Đã gửi yêu cầu đính chính cho BTC.");setProfessionalEvents([]);setProfessionalLineups([]);setDirty(false);');
replace('<button className="rf-button" disabled={disabled||!validScores} type="button" onClick={()=>void requestCorrection()}>','<RefereeProfessionalCorrectionFields context={context} events={professionalEvents} lineups={professionalLineups} onEvents={value=>{setProfessionalEvents(value);setDirty(true);}} onLineups={value=>{setProfessionalLineups(value);setDirty(true);}}/><button className="rf-button" disabled={disabled||!validScores||professionalLineups.some(p=>!Number.isInteger(p.jerseyNumber)||p.jerseyNumber<1||p.jerseyNumber>99)||professionalEvents.some(e=>e.eventType!=="INCIDENT"&&!e.playerId)} type="button" onClick={()=>void requestCorrection()}>');
fs.writeFileSync(path,s);
const p='output/administration-qa.cjs';s=fs.readFileSync(p,'utf8');
s=s.replace(" await require('../services/match-service/dist/db/matchCaseSupplementMigration').applyMatchCaseSupplementMigration(process.env.DATABASE_URL);"," await require('../services/match-service/dist/db/matchCaseSupplementMigration').applyMatchCaseSupplementMigration(process.env.DATABASE_URL);\n await require('../services/match-service/dist/db/matchCorrectionProposalMigration').applyMatchCorrectionProposalMigration(process.env.DATABASE_URL);");
s=s.replace("process.argv.includes('--incident-only')?'./administration-incident-cases.cjs'","process.argv.includes('--correction-only')?'./administration-correction-cases.cjs':process.argv.includes('--incident-only')?'./administration-incident-cases.cjs'");
fs.writeFileSync(p,s);
