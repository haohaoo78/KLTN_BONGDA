const fs=require('node:fs');let p='apps/web-client/src/components/referee/RefereeOperationPage.tsx',s=fs.readFileSync(p,'utf8');
for(const [a,b]of [
 ['lineupChanges:professionalLineups,reason:reason.trim()','lineupChanges:professionalLineups,reportChanges:professionalReport,reason:reason.trim()'],
 ['setProfessionalLineups([]);setDirty(false);','setProfessionalLineups([]);setProfessionalReport(undefined);setDirty(false);'],
 ['<RefereeProfessionalCorrectionFields context={context}', '<RefereeReportCorrectionFields context={context} value={professionalReport} onChange={value=>{setProfessionalReport(value);setDirty(true);}}/><RefereeProfessionalCorrectionFields context={context}'],
 ['disabled={disabled||!validScores||professionalLineups.some','disabled={disabled||!validScores||professionalReport?.attendance!=null&&(!Number.isInteger(professionalReport.attendance)||professionalReport.attendance<0)||professionalLineups.some']
]){if(!s.includes(a))throw Error('Missing report UI anchor');s=s.replace(a,b);}fs.writeFileSync(p,s);
p='apps/web-client/src/components/MatchOperationsPanel.tsx';s=fs.readFileSync(p,'utf8').replace('item.request.proposedResult.eventChanges?.length||item.request.proposedResult.lineupChanges?.length?<ProfessionalCorrectionSummary','item.request.proposedResult.eventChanges?.length||item.request.proposedResult.lineupChanges?.length||item.request.proposedResult.reportChanges?<ProfessionalCorrectionSummary');fs.writeFileSync(p,s);
