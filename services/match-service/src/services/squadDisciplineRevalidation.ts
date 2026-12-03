import { getPool } from "../lib/db";
import { checkPlayerSuspension } from "../discipline/services/disciplineService";
import { squadHistory, squadTransaction } from "../repositories/matchSquadRepository";
import { publishMatchUpdate } from "../realtime/matchRealtime";
import { notifyMatchCaptains, notifyMatchReferees } from "./matchPreparationNotification";
import { matchRoster } from "./matchSquadService";

/** Keep the submitted snapshot intact; invalidate only its field approval. */
export async function revalidateDisciplineSquads(tournamentId:string, requireSynchronized=false){
 const pool=getPool();
 const pending=await pool.query(`SELECT 1 FROM match_event_discipline_outbox o LEFT JOIN match_events e ON e.id=o.event_id
  WHERE o.processed_at IS NULL AND (o.payload->>'tournamentId'=$1 OR EXISTS(SELECT 1 FROM matches m WHERE m.id=e.match_id AND m.tournament_id=$1::uuid)) LIMIT 1`,[tournamentId]);
 if(pending.rowCount){if(requireSynchronized)throw new Error('Discipline projection is pending; retain revalidation for retry');return;}
 const candidates=(await pool.query(`SELECT DISTINCT m.id AS match_id,l.team_id,l.player_id FROM matches m
  JOIN match_squads s ON s.match_id=m.id AND s.submitted_at IS NOT NULL
  JOIN lineups l ON l.match_id=s.match_id AND l.team_id=s.team_id
  WHERE m.tournament_id=$1 AND m.status IN ('SCHEDULED','LINEUP_CONFIRMED')`,[tournamentId])).rows;
 for(const candidate of candidates){
  if(!await checkPlayerSuspension(candidate.player_id,tournamentId,candidate.match_id))continue;
  const changed=await squadTransaction(candidate.match_id,async(c,m)=>{
   if(!['SCHEDULED','LINEUP_CONFIRMED'].includes(m.status))return null;
   const member=await c.query('SELECT 1 FROM lineups WHERE match_id=$1 AND team_id=$2 AND player_id=$3',[m.id,candidate.team_id,candidate.player_id]);
   if(!member.rowCount)return null;
   const squad=(await c.query('SELECT * FROM match_squads WHERE match_id=$1 AND team_id=$2',[m.id,candidate.team_id])).rows[0];
   if(!squad?.submitted_at)return null;
   const prior=await c.query(`SELECT 1 FROM match_squad_history WHERE match_id=$1 AND team_id=$2 AND revision=$3
    AND action='ELIGIBILITY_CHANGED' AND snapshot->>'playerId'=$4 LIMIT 1`,[m.id,candidate.team_id,squad.revision,candidate.player_id]);
   if(prior.rowCount)return squad.revision as number;
   await c.query('UPDATE match_squads SET reviewed_by=NULL,reviewed_at=NULL WHERE match_id=$1 AND team_id=$2',[m.id,candidate.team_id]);
   if(m.status==='LINEUP_CONFIRMED')await c.query("UPDATE matches SET status='SCHEDULED',updated_at=NOW() WHERE id=$1",[m.id]);
   await squadHistory(c,m.id,candidate.team_id,squad.revision,'ELIGIBILITY_CHANGED',squad.submitted_by,'Cầu thủ trong đội hình đã gửi đang bị treo giò; cần cập nhật trước khi xác nhận.',{playerId:candidate.player_id});
   await publishMatchUpdate(c,m.id,'match.lineup.changed');return squad.revision as number;
  });
  if(changed!==null){
   const player=(await matchRoster(tournamentId,candidate.team_id,candidate.match_id)).players.find(player=>player.id===candidate.player_id);
   const body=`Trận ${candidate.match_id}: ${player?.fullName??'Cầu thủ trong đội hình đã gửi'} đang bị treo giò. ${player?.reasons.join(' ')??''} Mở đội hình để xem thời hạn xử lý. Phiên bản lịch sử được giữ nguyên.`;
   const key=`squad-eligibility:${candidate.match_id}:${candidate.team_id}:${changed}:${candidate.player_id}`;
   const failures=await notifyMatchCaptains([candidate.team_id],candidate.match_id,tournamentId,'Đội hình cần cập nhật do án treo giò',body,key);
   const refereeFailures=await notifyMatchReferees(candidate.match_id,tournamentId,'Đội hình đã gửi không còn hợp lệ',body,key);
   if(failures.length||refereeFailures.length)throw new Error('Discipline lineup notification delivery incomplete');
  }
 }
}
