import type { KnockoutBracketSlot } from "../api/competition";

type OfficialMatchEvidence = {
  id?: string;
  matchId?: string;
  status?: string | null;
  resultStatus?: string | null;
  winnerTeamId?: string | null;
  forfeit?: boolean;
  resolved?: boolean;
};

/** Read the published bronze winner independently of the final/champion. */
export function officialThirdPlaceTeamId(
  slot: KnockoutBracketSlot | null | undefined,
  evidence: OfficialMatchEvidence | null | undefined,
): string | null {
  if (!slot || slot.slotType !== "THIRD_PLACE" || !slot.matchId || !evidence) return null;
  if ((evidence.matchId ?? evidence.id) !== slot.matchId) return null;
  const official = evidence.resultStatus === "APPROVED" || evidence.status === "APPROVED"
    || (evidence.forfeit === true && evidence.resolved === true);
  if (!official) return null;
  if (slot.winnerTeamId && evidence.winnerTeamId && slot.winnerTeamId !== evidence.winnerTeamId) return null;
  const winner = evidence.winnerTeamId ?? slot.winnerTeamId;
  return winner && (winner === slot.homeTeamId || winner === slot.awayTeamId) ? winner : null;
}
