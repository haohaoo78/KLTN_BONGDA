import type { Team, TournamentRegistrationOption } from "../api/competition";

/** Only offer registration for a managed team approved by the server's school checks. */
export function findEligibleRegistrationTeam(
  tournamentId: string,
  teams: ReadonlyArray<Pick<Team, "id" | "institutionId">>,
  optionsByInstitution: Readonly<Record<string, readonly TournamentRegistrationOption[]>>,
) {
  return teams.find((team) => team.institutionId && optionsByInstitution[team.institutionId]
    ?.some((option) => option.tournament.id === tournamentId && option.eligible));
}
