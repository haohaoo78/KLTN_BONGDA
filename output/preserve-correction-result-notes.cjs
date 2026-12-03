const fs=require('node:fs'),p='apps/web-client/src/components/referee/RefereeOperationPage.tsx';let s=fs.readFileSync(p,'utf8');
const a='{...scoreInput(),eventChanges:professionalEvents';if(!s.includes(a))throw Error('Correction payload anchor missing');s=s.replace(a,'{...scoreInput(),notes:context.result?.notes??undefined,eventChanges:professionalEvents');fs.writeFileSync(p,s);
