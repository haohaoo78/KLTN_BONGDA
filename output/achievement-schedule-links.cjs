const fs=require('node:fs');const file='apps/web-client/src/components/LiveMatchCenterPanel.tsx';let s=fs.readFileSync(file,'utf8');
function r(a,b){if(!s.includes(a))throw Error('Missing schedule link target: '+a.slice(0,60));s=s.replace(a,b)}
r('import ', 'import {ProfileLink} from "./ProfileLink";\nimport ');
r('return <span className="live-team-identity">','return <ProfileLink kind="teams" id={id} className="live-team-identity">');
r('<span>{name}</span></span>;','<span>{name}</span></ProfileLink>;');
const keyboard='role="button" tabIndex={0} onKeyDown={event=>{if(event.target===event.currentTarget&&["Enter"," "].includes(event.key)){event.preventDefault();event.currentTarget.click()}}}';
r('<button className="live-match-card" type="button"','<div className="live-match-card" '+keyboard);
r('Theo dõi trực tiếp ↗</small></button>;','Theo dõi trực tiếp ↗</small></div>;');
r('<button className="live-fixture-row" type="button"','<div className="live-fixture-row" '+keyboard);
const rowStart=s.indexOf('<div className="live-fixture-row"'),rowEnd=s.indexOf('</button>',rowStart);if(rowStart<0||rowEnd<0)throw Error('Missing row end');s=s.slice(0,rowEnd)+'</div>'+s.slice(rowEnd+9);
fs.writeFileSync(file,s);console.log('Schedule identities linked');
