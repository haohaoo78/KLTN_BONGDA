const fs=require('fs');function edit(path,replacements){let s=fs.readFileSync(path,'utf8');for(const [a,b]of replacements){if(!s.includes(a))throw Error(path+': missing '+a.slice(0,80));s=s.replace(a,b);}fs.writeFileSync(path,s);}
edit('services/match-service/src/db/migrate.ts',[["import { applyMatchCorrectionDeliveryMigration } from './matchCorrectionDeliveryMigration';","import { applyMatchCorrectionDeliveryMigration } from './matchCorrectionDeliveryMigration';\nimport { applyMatchClockInterruptionMigration } from './matchClockInterruptionMigration';"],['await applyMatchCorrectionDeliveryMigration(matchDatabaseUrl);','await applyMatchCorrectionDeliveryMigration(matchDatabaseUrl);\n  await applyMatchClockInterruptionMigration(matchDatabaseUrl);']]);
edit('services/match-service/src/repositories/matchClockRepository.ts',[
 ['import { matchFieldAvailability } from "../services/matchFieldAvailability";','import { matchFieldAvailability } from "../services/matchFieldAvailability";\nimport { CLOCK_INTERRUPTION_REASONS } from "@sfl/shared";\nimport { closeClockInterruption,readClockTiming } from "./matchClockTimingRepository";'],
 ['timing_model_version?:number};','timing_model_version?:number;added_time_declared_at?:Date|null};'],
 ['addedTimeSeconds:row.added_time_seconds??0,','addedTimeSeconds:row.added_time_seconds??0,addedTimeDeclaredAt:iso(row.added_time_declared_at),'],
 ['const r=row.rows[0];return mapClock(r.match_id?r:', 'const r=row.rows[0];const clock=mapClock(r.match_id?r:'],
 ['r.match_status,await matchOperationNow(matchId));','r.match_status,await matchOperationNow(matchId));return {...clock,...await readClockTiming(getPool(),matchId,clock,await getEffectiveMatchRules(matchId))};'],
 ['const now=await matchOperationNow(matchId,client),time=clockAccrued(row,now);','const now=await matchOperationNow(matchId,client),time=clockAccrued(row,now);\n await closeClockInterruption(client,matchId,actorId,now);'],
 ['addedTimeSeconds:row.added_time_seconds??0,interruption:row.interruption_kind??null,rules,action,options,','addedTimeSeconds:row.added_time_seconds??0,addedTimeDeclaredAt:row.added_time_declared_at?.toISOString()??null,now:now.getTime(),phaseStartedAt:row.phase_started_at?.toISOString()??null,interruption:row.interruption_kind??null,rules,action,options,'],
 ['  const next=transitionMatchClock(row.phase,row.is_running,action),phaseChanged=next.phase!==row.phase;',`  const realNow=new Date();
  if(action==="SUSPEND_PLAY"||action==="PAUSE"){
   if((await c.query("SELECT 1 FROM match_clock_interruptions WHERE match_id=$1 AND ended_at IS NULL",[matchId])).rowCount)throw new AppError(409,"Đang có một khoảng gián đoạn; hãy tiếp tục trận trước.","CLOCK_INTERRUPTION_ACTIVE");
   const code=CLOCK_INTERRUPTION_REASONS.find(r=>r.code===options.reasonCode),reason=code?.label??options.reason?.trim()??"Dừng tính giờ theo điều lệ";
   const counts=action!=="PAUSE"&&(options.countsTowardsAddedTime??code?.defaultCounts??true);
   await c.query("INSERT INTO match_clock_interruptions(match_id,phase,reason_code,reason,note,counts_towards_added_time,started_at,real_started_at,started_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)",[matchId,row.phase,code?.code??"OTHER",reason,options.note?.trim()||null,counts,now,realNow,actorId]);
  }
  if(action==="RESUME")await closeClockInterruption(c,matchId,actorId,now,realNow);
  if(PLAYING_CLOCK_PHASES.includes(row.phase)){
   await c.query("INSERT INTO match_clock_periods(match_id,phase,started_at) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",[matchId,row.phase,row.phase_started_at??row.started_at??now]);
   await c.query("UPDATE match_clock_periods SET elapsed_milliseconds=$3,ended_at=CASE WHEN $4 THEN $5 ELSE ended_at END,real_ended_at=CASE WHEN $4 THEN $6 ELSE real_ended_at END,added_time_seconds=CASE WHEN $7 THEN $8 ELSE added_time_seconds END WHERE match_id=$1 AND phase=$2",[matchId,row.phase,time.elapsedMilliseconds,action==="END_PERIOD",now,realNow,action==="DECLARE_ADDED_TIME",options.addedTimeSeconds??null]);
  }
  const next=transitionMatchClock(row.phase,row.is_running,action),phaseChanged=next.phase!==row.phase;
  if(phaseChanged&&PLAYING_CLOCK_PHASES.includes(next.phase))await c.query("INSERT INTO match_clock_periods(match_id,phase,started_at,real_started_at) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",[matchId,next.phase,now,realNow]);`],
 ['interruption_reason=$16,timing_model_version=1','interruption_reason=$16,added_time_declared_at=CASE WHEN phase<>$2 THEN NULL WHEN $18 THEN $8 ELSE added_time_declared_at END,timing_model_version=1'],
 ['interruption?options.reason?.trim()||null:null,expectedVersion]);','interruption?(CLOCK_INTERRUPTION_REASONS.find(r=>r.code===options.reasonCode)?.label??options.reason?.trim()??null):null,expectedVersion,action==="DECLARE_ADDED_TIME"]);'],
 ['await publishMatchUpdate(c,matchId,"match.clock.changed");await c.query("COMMIT");return mapClock(saved.rows[0],next.matchStatus??match.status,now);','await publishMatchUpdate(c,matchId,"match.clock.changed");const clock=mapClock(saved.rows[0],next.matchStatus??match.status,now);const result={...clock,...await readClockTiming(c,matchId,clock,rules,realNow)};await c.query("COMMIT");return result;'],
]);
edit('services/match-service/src/controllers/matchController.ts',[
 ['{reason:req.body.reason,addedTimeSeconds:req.body.addedTimeSeconds}', '{reason:req.body.reason,reasonCode:req.body.reasonCode,note:req.body.note,countsTowardsAddedTime:req.body.countsTowardsAddedTime,addedTimeSeconds:req.body.addedTimeSeconds}'],
 ['interruption:clock.interruption,reviewRequired:clock.reviewRequired}', 'interruption:clock.interruption,reviewRequired:clock.reviewRequired,periodBaseSeconds:clock.periodBaseSeconds,nominalPeriodSeconds:clock.nominalPeriodSeconds,displayElapsedSeconds:clock.displayElapsedSeconds,addedTimeDeclaredAt:clock.addedTimeDeclaredAt,breakEndsAt:clock.breakEndsAt,breakDurationSeconds:clock.breakDurationSeconds,serverRealNow:clock.serverRealNow,interruptionReason:clock.interruption?clock.interruptionReason:null,interruptionDurationMilliseconds:clock.interruptionDurationMilliseconds,interruptionStartedAtReal:clock.interruptionStartedAtReal,interruptionSummary:clock.interruptionSummary}'],
]);
edit('services/match-service/src/repositories/matchReportRepository.ts',[
 ['const [players,events,clock,periods]=await Promise.all([','const [players,events,clock,periods,recordedPeriods,interruptions]=await Promise.all(['],
 ["c.query('SELECT action,version,before_snapshot,after_snapshot,occurred_at FROM match_clock_action_history WHERE match_id=$1 ORDER BY version',[input.matchId])", "c.query('SELECT action,version,before_snapshot,after_snapshot,occurred_at FROM match_clock_action_history WHERE match_id=$1 ORDER BY version',[input.matchId]),\n  c.query('SELECT * FROM match_clock_periods WHERE match_id=$1 ORDER BY started_at',[input.matchId]),\n  c.query('SELECT * FROM match_clock_interruptions WHERE match_id=$1 ORDER BY real_started_at',[input.matchId])"],
 ['shootout:await getMatchShootout(input.matchId,c),periods:periods.rows,','shootout:await getMatchShootout(input.matchId,c),periods:periods.rows,timing:{periods:recordedPeriods.rows,interruptions:interruptions.rows},'],
]);
edit('services/match-service/src/models/match.ts', [['periods?: Array<Record<string, unknown>>;','periods?: Array<Record<string, unknown>>;\n  timing?: {periods:Array<Record<string,unknown>>;interruptions:Array<Record<string,unknown>>};']]);
