import type { PoolClient } from "pg";

type Query = Pick<PoolClient, "query">;
type MatchPlayer = { playerId: string; isStarting: boolean };

export async function matchFieldAvailability<T extends MatchPlayer>(client: Query, matchId: string, players: T[],reviewedLegacyReport=false) {
  const result = await client.query<{ player_id: string; status: string }>(
    "SELECT player_id,status FROM match_player_field_checks WHERE match_id=$1",
    [matchId],
  );
  const statuses = new Map(result.rows.map(row => [row.player_id, row.status]));
  const present = new Set(result.rows.filter(row => row.status === "PRESENT_VALID").map(row => row.player_id));
  // The public/managed lineup reader already preserves confirmed legacy lineups.
  // A reviewed historical correction can use that existing signed source only
  // when the match has no field-check records at all; never override an absence.
  if(reviewedLegacyReport&&result.rows.length===0){
    const legacy=await client.query<{player_id:string}>(`SELECT l.player_id FROM lineups l JOIN match_reports report ON report.match_id=l.match_id
      WHERE l.match_id=$1 AND l.confirmed_at IS NOT NULL AND report.status='APPROVED'
      AND (SELECT COUNT(DISTINCT team_id) FROM lineups WHERE match_id=$1 AND confirmed_at IS NOT NULL)=2`,[matchId]);
    legacy.rows.forEach(row=>present.add(row.player_id));
  }
  return {
    players: players.map(player => ({ ...player, isStarting: player.isStarting && present.has(player.playerId) })),
    statuses,
    present,
  };
}
