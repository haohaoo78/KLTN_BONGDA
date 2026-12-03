import type {PoolClient} from "pg";
import {periodTiming,clockBreakSeconds,summarizeClockInterruptions,type MatchClockInterruption,type MatchClockPeriod,type MatchClockState,type EffectiveMatchRules} from "@sfl/shared";
type Query=Pick<PoolClient,"query">;
export async function readClockTiming(q:Query,matchId:string,clock:MatchClockState,rules:EffectiveMatchRules,realNow=new Date()){
 // A transaction supplies one pg client; serialize queries on that connection.
 const stops=await q.query("SELECT * FROM match_clock_interruptions WHERE match_id=$1 ORDER BY real_started_at,id",[matchId]);
 const periods=await q.query("SELECT * FROM match_clock_periods WHERE match_id=$1 ORDER BY started_at",[matchId]);
 const iso=(v:Date|null)=>v?new Date(v).toISOString():null;
 const interruptions:MatchClockInterruption[]=stops.rows.map(r=>({id:r.id,phase:r.phase,reasonCode:r.reason_code,reason:r.reason,note:r.note,countsTowardsAddedTime:r.counts_towards_added_time,startedAt:iso(r.started_at)!,endedAt:iso(r.ended_at),realStartedAt:iso(r.real_started_at)!,realEndedAt:iso(r.real_ended_at),durationMilliseconds:r.real_ended_at?Number(r.duration_milliseconds):Math.max(0,realNow.getTime()-new Date(r.real_started_at).getTime())}));
 const recorded:MatchClockPeriod[]=periods.rows.map(r=>({phase:r.phase,startedAt:iso(r.started_at)!,endedAt:iso(r.ended_at),realStartedAt:iso(r.real_started_at),realEndedAt:iso(r.real_ended_at),elapsedMilliseconds:r.ended_at?Number(r.elapsed_milliseconds):clock.phase===r.phase?clock.elapsedMilliseconds??clock.elapsedSeconds*1000:Number(r.elapsed_milliseconds),addedTimeSeconds:r.added_time_seconds}));
 const timing=periodTiming(clock.phase,Number(rules.rules.values.periodMinutes),rules.extraTimeMinutes),last=recorded.filter(p=>p.endedAt).at(-1);
 let displayElapsedSeconds=timing?timing.baseMinute*60+clock.elapsedSeconds:last?(periodTiming(last.phase,Number(rules.rules.values.periodMinutes),rules.extraTimeMinutes)?.baseMinute??0)*60+Math.floor(last.elapsedMilliseconds/1000):clock.totalElapsedSeconds;
 if(!timing&&!last&&clock.phase!=="NOT_STARTED"){
  const history=await q.query("SELECT before_snapshot,after_snapshot FROM match_clock_action_history WHERE match_id=$1 AND action='END_PERIOD' AND before_snapshot->>'phase'<>'PENALTIES' ORDER BY version DESC LIMIT 1",[matchId]);const h=history.rows[0];
  if(h){const p=h.before_snapshot,end=h.after_snapshot.updated_at,t=periodTiming(p.phase,Number(rules.rules.values.periodMinutes),rules.extraTimeMinutes);if(t)displayElapsedSeconds=t.baseMinute*60+Math.floor((Number(p.elapsed_milliseconds??p.elapsed_seconds*1000)+(p.is_running&&p.started_at?Math.max(0,Date.parse(end)-Date.parse(p.started_at)):0))/1000);}
 }
 const breakDurationSeconds=clockBreakSeconds(clock.phase,rules.rules.values,rules.decisionMethod==="EXTRA_TIME_THEN_PENALTIES"),active=interruptions.find(i=>!i.endedAt);
 return {periodBaseSeconds:timing?.baseMinute!=null?timing.baseMinute*60:0,nominalPeriodSeconds:timing?.nominalSeconds??null,displayElapsedSeconds,breakDurationSeconds,breakEndsAt:breakDurationSeconds&&clock.phaseStartedAt?new Date(Date.parse(clock.phaseStartedAt)+breakDurationSeconds*1000).toISOString():null,serverRealNow:realNow.toISOString(),interruptions,interruptionSummary:summarizeClockInterruptions(interruptions,clock.phase),interruptionDurationMilliseconds:active?.durationMilliseconds??0,interruptionStartedAtReal:active?.realStartedAt??null,periods:recorded};
}
export async function closeClockInterruption(q:Query,matchId:string,actorId:string,effectiveNow:Date,realNow=new Date()){
 return q.query("UPDATE match_clock_interruptions SET ended_at=$2,real_ended_at=$3,duration_milliseconds=GREATEST(0,FLOOR(EXTRACT(EPOCH FROM ($3::timestamptz-real_started_at))*1000))::bigint,ended_by=$4 WHERE match_id=$1 AND ended_at IS NULL RETURNING id",[matchId,effectiveNow,realNow,actorId]);
}
