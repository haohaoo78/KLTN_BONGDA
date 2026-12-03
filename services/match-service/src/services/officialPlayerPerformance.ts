type Row=Record<string,any>;
const phases=['FIRST_HALF','SECOND_HALF','EXTRA_TIME_FIRST_HALF','EXTRA_TIME_SECOND_HALF'];
const enters=new Set(['SUBSTITUTION_IN','REPLACEMENT_IN','PLAYER_RETURN']);
const leaves=new Set(['SUBSTITUTION_OUT','PLAYER_LEAVE','RED_CARD','SECOND_YELLOW_CARD']);

/** Unknown timestamps stay unknown. Breaks and previous-half added time never
 * become playing minutes in a subsequent half. No wall-clock approximation. */
export function recordedPlayingMinutes(starting:boolean,events:Row[],periods:Row[]):number|null{
 const played=periods.filter(p=>phases.includes(p.phase)).sort((a,b)=>phases.indexOf(a.phase)-phases.indexOf(b.phase));
 if(!played.some(p=>p.phase==='FIRST_HALF')||!played.some(p=>p.phase==='SECOND_HALF')||played.some(p=>!p.ended_at||!Number.isFinite(Number(p.elapsed_milliseconds))))return null;
 const changes=events.filter(e=>enters.has(e.event_type)||leaves.has(e.event_type));
 if(changes.some(e=>!played.some(p=>p.phase===e.phase)||e.period_elapsed_seconds==null||!Number.isFinite(Number(e.period_elapsed_seconds))))return null;
 let active=starting,total=0;
 for(const period of played){
  const duration=Number(period.elapsed_milliseconds)/1000;let since=active?0:null;
  for(const event of changes.filter(e=>e.phase===period.phase).sort((a,b)=>Number(a.period_elapsed_seconds)-Number(b.period_elapsed_seconds)||Number(a.logical_sequence??a.event_sequence??0)-Number(b.logical_sequence??b.event_sequence??0))){
   const at=Number(event.period_elapsed_seconds);if(at<0||at>duration)return null;
   if(enters.has(event.event_type)){if(!active){active=true;since=at;}}
   else if(active){total+=at-(since??0);active=false;since=null;}
  }
  if(active)total+=duration-(since??0);
 }
 return Math.round(total/60*10)/10;
}

export function officialPlayerMatchRows(match:Row,events:Row[],lineups:Row[],periods:Row[]){
 const active=events.filter(e=>e.match_id===match.id&&!e.voided_at&&(!e.visibility||e.visibility==='PUBLIC'));
 const administrative=match.forfeit||match.result_origin==='ADMINISTRATIVE';
 return lineups.filter(l=>l.match_id===match.id&&[match.home_team_id,match.away_team_id].includes(l.team_id)).map(l=>{
  const own=active.filter(e=>e.player_id===l.player_id&&e.team_id===l.team_id);
  const valid=l.confirmed_at&&match.actual_started_at&&!administrative&&!['ABSENT','INELIGIBLE','MISMATCH'].includes(l.field_status);
  const started=Boolean(valid&&l.is_starting),substitute=Boolean(valid&&!l.is_starting&&own.some(e=>e.event_type==='SUBSTITUTION_IN'||e.event_type==='REPLACEMENT_IN'));
  const played=started||substitute;
  return {matchId:match.id,tournamentId:match.tournament_id,playerId:l.player_id,teamId:l.team_id,jerseyNumber:l.jersey_number,position:l.position,
   selected:true,started,substitute,played,participation:played?started?'STARTED':'SUBSTITUTE_USED':l.field_status==='ABSENT'?'ABSENT':['INELIGIBLE','MISMATCH'].includes(l.field_status)?'INELIGIBLE':!l.is_starting?'UNUSED_SUBSTITUTE':'UNCONFIRMED',
   minutesPlayed:played?recordedPlayingMinutes(started,own,periods.filter(p=>p.match_id===match.id)):0,
   yellowCards:own.filter(e=>['YELLOW_CARD','SECOND_YELLOW_CARD'].includes(e.event_type)).length,
   secondYellowCards:own.filter(e=>e.event_type==='SECOND_YELLOW_CARD').length,directRedCards:own.filter(e=>e.event_type==='RED_CARD').length,
   goals:0 as number|null,events:own.map(e=>({id:e.id,type:e.event_type,minute:e.minute,phase:e.phase,periodElapsedSeconds:e.period_elapsed_seconds}))};
 });
}
