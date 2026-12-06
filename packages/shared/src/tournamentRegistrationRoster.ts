export type TournamentRegistrationPlayer = {
  playerId: string;
  lineupRole: "STARTER" | "SUBSTITUTE";
  isGoalkeeper: boolean;
  position?: string | null;
};

/** Roster position and starting assignment are distinct. Older entries may lack a position. */
export function isRosterGoalkeeper(position: unknown, isStartingGoalkeeper: unknown): boolean {
  return position === "GK" || ((position == null || position === "") && isStartingGoalkeeper === true);
}
