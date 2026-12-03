import type {PoolClient} from 'pg';
import {AppError} from '../lib/errors';
import {mapEvent} from './matchEventMutationRepository';
import {matchStageScores} from '@sfl/shared';

/** Append the corrected canonical version; never rewrite a referee submission. */
export async function appendCorrectedReportSnapshot(c:PoolClient,request:Record<string,any>,actor:string,reason:string){
 const rows=(await c.query('SELECT * FROM match_reports WHERE match_id=$1 FOR UPDATE',[request.match_id])).rows;
 if(rows.length>1)throw new AppError(409,'Có nhiều biên bản cũ cần đối chiếu.','REPORT_HISTORY_REVIEW_REQUIRED');
 const report=rows[0];if(!report||report.status!=='APPROVED')return;
 const changes=request.proposed_result.reportChanges??{},version=report.version+1;
 const lineups=await c.query('SELECT * FROM lineups WHERE match_id=$1 ORDER BY team_id,is_starting DESC,jersey_number,player_id',[request.match_id]);
 const events=await c.query('SELECT * FROM match_events WHERE match_id=$1 AND voided_at IS NULL ORDER BY COALESCE(logical_sequence,event_sequence)',[request.match_id]);
 const result=await c.query('SELECT * FROM match_results WHERE match_id=$1',[request.match_id]);
 const clock=await c.query('SELECT * FROM match_clock_states WHERE match_id=$1',[request.match_id]);
 const previous=report.submission_snapshots?.[report.submission_snapshots.length-1]??{},names=new Map<string,string>();
 for(const p of previous.lineups??[])if(p.fullName)names.set(p.playerId,p.fullName);
 const r=result.rows[0],at=new Date().toISOString();
 const fields={attendance:changes.attendance!==undefined?changes.attendance:report.attendance,weather:changes.weather!==undefined?changes.weather.trim()||null:report.weather,notes:changes.notes!==undefined?changes.notes.trim()||null:report.notes};
 let halfHome=report.home_score_at_half_time,halfAway=report.away_score_at_half_time;
 if(request.proposed_result.eventChanges?.some((change:Record<string,any>)=>['GOAL','OWN_GOAL','PENALTY_GOAL'].includes(change.eventType)||request.original_result.events?.some((e:Record<string,any>)=>e.id===change.eventId&&['GOAL','OWN_GOAL','PENALTY_GOAL'].includes(e.event_type)))){
  const match=(await c.query('SELECT home_team_id,away_team_id FROM matches WHERE id=$1',[request.match_id])).rows[0],score=matchStageScores(events.rows.filter(e=>e.phase==='FIRST_HALF').map(mapEvent),match.home_team_id,match.away_team_id);halfHome=score.total.home;halfAway=score.total.away;
 }
 const snapshot={...previous,version,submittedAt:at,context:{...previous.context,correction:{requestId:request.id,appliedAt:at}},
  report:{...previous.report,...fields,submittedBy:actor,requiresOrganizerReview:report.requires_organizer_review,homeScoreAtHalfTime:halfHome,awayScoreAtHalfTime:halfAway},
  result:r?{homeScore:r.home_score,awayScore:r.away_score,homeExtraTimeScore:r.home_extra_time_score,awayExtraTimeScore:r.away_extra_time_score,homePenaltyScore:r.home_penalty_score,awayPenaltyScore:r.away_penalty_score}:null,
  lineups:lineups.rows.map(p=>({teamId:p.team_id,playerId:p.player_id,position:p.position,jerseyNumber:p.jersey_number,isStarting:p.is_starting,confirmedBy:p.confirmed_by,confirmedAt:p.confirmed_at,fullName:names.get(p.player_id)??null})),
  events:events.rows.map(p=>({...mapEvent(p),playerName:names.get(p.player_id)??null})),
  clock:clock.rows[0]?{phase:clock.rows[0].phase,elapsedSeconds:clock.rows[0].elapsed_seconds,totalElapsedSeconds:clock.rows[0].total_elapsed_seconds,updatedAt:clock.rows[0].updated_at}:null};
 await c.query('UPDATE match_reports SET attendance=$2,weather=$3,notes=$4,version=$5,submission_snapshots=submission_snapshots||$6::jsonb,home_score_at_half_time=$7,away_score_at_half_time=$8 WHERE id=$1',[report.id,fields.attendance,fields.weather,fields.notes,version,JSON.stringify([snapshot]),halfHome,halfAway]);
 await c.query("INSERT INTO match_report_reviews(report_id,status,review_note,reviewed_by,report_version) VALUES($1,'APPROVED',$2,$3,$4)",[report.id,`Đính chính ${request.id}: ${reason||request.reason}`,actor,version]);
}
