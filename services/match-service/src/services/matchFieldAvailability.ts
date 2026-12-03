import type { PoolClient } from "pg";

type Query = Pick<PoolClient, "query">;
type MatchPlayer = { playerId: string; isStarting: boolean };

export async function matchFieldAvailability<T extends MatchPlayer>(client: Query, matchId: string, players: T[]) {
  const result = await client.query<{ player_id: string; status: string }>(
    "SELECT player_id,status FROM match_player_field_checks WHERE match_id=$1",
    [matchId],
  );
  const statuses = new Map(result.rows.map(row => [row.player_id, row.status]));
  const present = new Set(result.rows.filter(row => row.status === "PRESENT_VALID").map(row => row.player_id));
  return {
    players: players.map(player => ({ ...player, isStarting: player.isStarting && present.has(player.playerId) })),
    statuses,
    present,
  };
}
