import { AppError } from "../lib/errors";

/** isGoalkeeper selects the starting goalkeeper; natural position remains separate. */
export function normalizeStartingGoalkeeper(input: {
  lineupRole: string;
  position: string | null | undefined;
  isGoalkeeper: unknown;
}): boolean {
  if (input.lineupRole === "SUBSTITUTE") {
    if (input.isGoalkeeper === true) {
      throw new AppError(400, "Chỉ cầu thủ đá chính được chỉ định là thủ môn bắt chính", "INVALID_STARTING_LINEUP");
    }
    return false;
  }
  return input.isGoalkeeper === true || input.position === "GK";
}
