import type { SquadWorkspace } from "../api/matchSquad";
import type { Match, PublicFixtureBundle, FixtureGroupStandings, Tournament } from "../api/competition";

export const lineupLabels = {
  ACTION: "Cần xử lý", EMPTY: "Chưa chuẩn bị", DRAFT: "Đã lưu nháp", UPDATE: "Cần cập nhật",
  CORRECTION: "Trọng tài yêu cầu chỉnh sửa", SUPPLEMENT: "Trọng tài yêu cầu nộp bổ sung",
  SUBMITTED: "Đã gửi đội hình", CHECKING: "Đang kiểm tra", APPROVED: "Đã xác nhận đủ điều kiện",
  LOCKED: "Đã khóa đội hình", UNOPENED: "Chưa mở chuẩn bị",
};
export type LineupFilter = "" | keyof typeof lineupLabels;
export type TeamLineupView = {
  key: Exclude<LineupFilter, "" | "ACTION">; label: string; action: string; editable: boolean;
  warning?: string; deadline?: number; requestedCorrection?: boolean; invalidPlayers: Array<{ name: string; reasons: string[] }>;
};

/** Presentation of existing editor permissions; never grants rights or alters a saved squad. */
export function teamLineupView(data: SquadWorkspace, now: number): TeamLineupView {
  const { squad, rules, schedule, match, tournament } = data, v = rules.rules.values;
  const kickoff = Date.parse(schedule?.scheduledDate ?? "");
  const minutes = v.lineupEditMinutes ?? v.lineupSubmissionMinutes;
  const preparing = Number.isFinite(kickoff) && typeof minutes === "number" && now >= kickoff - minutes * 60000;
  const correction = preparing && now < kickoff && squad.status === "CHANGES_REQUESTED" && Boolean(squad.submittedAt) && !squad.lockedAt;
  const supplement = !squad.submittedAt && squad.lateSubmissionRequest?.status === "OPEN" && now < kickoff && now < Date.parse(squad.lateSubmissionRequest.deadlineAt);
  const submitMinutes = [v.lineupEditMinutes, v.lineupSubmissionMinutes].filter((n): n is number => typeof n === "number");
  const deadline = supplement ? Date.parse(squad.lateSubmissionRequest!.deadlineAt) : correction ? kickoff : squad.submittedAt
    ? typeof v.lineupEditMinutes === "number" ? kickoff - v.lineupEditMinutes * 60000 : undefined
    : submitMinutes.length ? kickoff - Math.max(...submitMinutes) * 60000 : undefined;
  const eligibleContext = match.status === "SCHEDULED" && schedule?.status === "PUBLISHED" && ["PREPARING", "IN_PROGRESS"].includes(tournament.status);
  const editable = eligibleContext && !squad.lockedAt && (!preparing || correction || supplement) && (deadline === undefined || now <= deadline);
  const invalidPlayers = squad.entries.flatMap(entry => {
    const player = data.roster.players.find(p => p.id === entry.playerId);
    return player?.eligible ? [] : [{ name: player?.fullName ?? "Cầu thủ không còn trong roster", reasons: player?.reasons ?? ["Không thuộc roster hiện hành"] }];
  });
  let key: TeamLineupView["key"] = "EMPTY";
  if (squad.submittedAt && (!squad.valid || invalidPlayers.length)) key = "UPDATE";
  else if (squad.status === "CHANGES_REQUESTED" && squad.submittedAt) key = "CORRECTION";
  else if (squad.lateSubmissionRequest?.status === "OPEN" && !squad.submittedAt) key = "SUPPLEMENT";
  else if (squad.lockedAt || !editable && (!preparing || now >= kickoff)) key = "LOCKED";
  else if (squad.submittedAt) key = squad.reviewedAt ? "APPROVED" : preparing ? "CHECKING" : "SUBMITTED";
  else if (preparing) key = "LOCKED";
  else if (squad.revision > 0) key = "DRAFT";
  if (schedule?.status !== "PUBLISHED" || !["PREPARING", "IN_PROGRESS", "COMPLETED"].includes(tournament.status)) key = "UNOPENED";
  let warning = invalidPlayers.length ? `${invalidPlayers.length} cầu thủ không còn đủ điều kiện.` : squad.submittedAt && !squad.valid ? squad.issues.map(i => i.message).join(" ") : undefined;
  const waiting = data.demoTime?.waitingTeams?.find(team => team.teamId === squad.teamId);
  if (waiting || squad.responseChoice === "KEEP_WAIT") warning = [warning, `Đang chờ đủ cầu thủ${waiting ? `: ${waiting.present}/${waiting.minimum} người tối thiểu` : " theo cam kết"}; trọng tài theo dõi thời gian chờ tại sân.`].filter(Boolean).join(" ");
  if (!editable && ["UPDATE", "CORRECTION", "SUPPLEMENT"].includes(key)) warning = [warning, "Đã hết quyền chỉnh sửa. Liên hệ trọng tài/BTC xử lý theo quy trình trước trận."].filter(Boolean).join(" ");
  if (key === "UNOPENED") warning = "Lịch hoặc trạng thái giải chưa cho phép chuẩn bị đội hình.";
  if (key === "LOCKED" && !warning) warning = now >= kickoff ? "Đã đến giờ thi đấu; không thể gửi lại đội hình." : "Đội hình đã chốt; chỉ được sửa khi trọng tài yêu cầu.";
  if (!editable && !squad.submittedAt && key === "LOCKED") warning = `Chưa gửi đội hình. ${warning ?? "Đã hết hạn gửi."} Liên hệ trọng tài/BTC xử lý theo quy trình trước trận.`;
  if (rules.missing?.LINEUP?.length) warning = [warning, `Điều lệ còn thiếu: ${rules.missing.LINEUP.join("; ")}.`].filter(Boolean).join(" ");
  const requestedCorrection = squad.status === "CHANGES_REQUESTED" && Boolean(squad.submittedAt);
  return { key, label: requestedCorrection && key !== "CORRECTION" ? `${lineupLabels[key]} · ${lineupLabels.CORRECTION}` : lineupLabels[key], requestedCorrection, editable, deadline: editable ? deadline : undefined, invalidPlayers, warning,
    action: !editable ? "Xem đội hình" : squad.status === "CHANGES_REQUESTED" && squad.submittedAt ? "Xử lý yêu cầu" : key === "SUPPLEMENT" ? "Nộp bổ sung đội hình" : squad.submittedAt ? "Cập nhật đội hình" : key === "DRAFT" ? "Tiếp tục chuẩn bị" : "Chuẩn bị đội hình" };
}

export function matchesLineupFilter(view: TeamLineupView | undefined, filter: LineupFilter) {
  return !filter || Boolean(view && (filter === "ACTION" ? view.editable && ["EMPTY", "DRAFT", "UPDATE", "CORRECTION", "SUPPLEMENT"].includes(view.key) : filter === "CORRECTION" ? view.requestedCorrection : view.key === filter));
}
export type TeamScheduleMeta = { fixtures: PublicFixtureBundle; standings: FixtureGroupStandings | null };
export function scheduleMatchMeta(match: Match, tournament: Tournament | undefined, meta?: TeamScheduleMeta) {
  const slot = meta?.fixtures.bracket.find(s => s.matchId === match.id);
  const maxRound = Math.max(0, ...(meta?.fixtures.bracket.filter(s => s.slotType !== "THIRD_PLACE").map(s => s.roundNumber) ?? []));
  const roundNumber = slot?.roundNumber ?? match.roundNumber;
  const knockoutRoundName = (item: { slotType: string; roundNumber: number }) => item.slotType === "THIRD_PLACE" ? "Tranh hạng ba" : item.roundNumber === maxRound ? "Chung kết" : item.roundNumber === maxRound - 1 ? "Bán kết" : item.roundNumber === maxRound - 2 ? "Tứ kết" : `Vòng 1/${2 ** (maxRound - item.roundNumber)}`;
  const round = slot ? knockoutRoundName(slot) : roundNumber ? `Vòng ${roundNumber}` : match.round ?? "Chưa xác định vòng";
  const knockout = match.stage === "KNOCKOUT" || tournament?.competitionFormat === "KNOCKOUT";
  const group = match.groupId ? meta?.standings?.groups.find(g => g.groupId === match.groupId)?.name ?? (match.round?.match(/Bảng\s+[^·]+/)?.[0]?.trim() ?? "") : "";
  const source = (side: "home" | "away") => {
    const qualification = side === "home" ? slot?.homeQualification : slot?.awayQualification;
    if (qualification) return `Hạng ${qualification.groupRank} ${meta?.standings?.groups.find(g => g.groupId === qualification.groupId)?.name ?? "bảng"}`;
    const id = side === "home" ? slot?.homeSourceSlotId : slot?.awaySourceSlotId;
    const parent = meta?.fixtures.bracket.find(s => s.id === id);
    return parent ? `${(side === "home" ? slot?.homeSourceOutcome : slot?.awaySourceOutcome) === "LOSER" ? "Thua" : "Thắng"} ${knockoutRoundName(parent)} · Trận ${parent.position}` : "Chưa xác định đối thủ";
  };
  return { stage: knockout ? "KNOCKOUT" : "GROUP", stageLabel: knockout ? "Vòng loại trực tiếp" : tournament?.competitionFormat === "ROUND_ROBIN" ? "Vòng tròn" : "Vòng bảng", group, round, roundNumber: roundNumber ?? 0, leg: knockout ? null : match.leg ?? null, homeSource: source("home"), awaySource: source("away") };
}

export function groupTeamSchedule(matches: Match[], tournaments: Map<string, Tournament>, metadata: Map<string, TeamScheduleMeta>) {
  const groups = new Map<string, { key: string; tournamentId: string; title: string; order: number; matches: Match[] }>();
  for (const match of matches) {
    const meta = scheduleMatchMeta(match, tournaments.get(match.tournamentId), metadata.get(match.tournamentId));
    const key = `${match.tournamentId}:${meta.stage}:${match.groupId ?? ""}:${meta.leg ?? ""}`;
    const title = [meta.stageLabel, meta.group, meta.leg !== null ? `Lượt ${meta.leg}` : ""].filter(Boolean).join(" · ");
    const group = groups.get(key) ?? { key, tournamentId: match.tournamentId, title, order: (meta.stage === "KNOCKOUT" ? 10000 : 0) + (meta.leg ?? 0), matches: [] };
    group.matches.push(match); groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => a.tournamentId.localeCompare(b.tournamentId) || a.order - b.order).map(group => ({ ...group, matches: group.matches.sort((a, b) => {
    const am = scheduleMatchMeta(a, tournaments.get(a.tournamentId), metadata.get(a.tournamentId)), bm = scheduleMatchMeta(b, tournaments.get(b.tournamentId), metadata.get(b.tournamentId));
    return am.roundNumber - bm.roundNumber || Number(bm.round === "Tranh hạng ba") - Number(am.round === "Tranh hạng ba") || (a.matchDate ?? "9999").localeCompare(b.matchDate ?? "9999");
  }) }));
}

/** Only official bracket identities/winners and complete backend standings, never frontend qualification calculations. */
export function teamJourney(teamId: string, tournament: Tournament, matches: Match[], meta?: TeamScheduleMeta) {
  const slots = meta?.fixtures.bracket ?? [], own = slots.filter(s => s.homeTeamId === teamId || s.awayTeamId === teamId);
  const final = slots.filter(s => s.slotType !== "THIRD_PLACE").sort((a, b) => b.roundNumber - a.roundNumber)[0];
  if (tournament.status === "COMPLETED") {
    if (final?.winnerTeamId === teamId) return "Vô địch · Hạng 1 chung cuộc";
    if (final?.winnerTeamId && (final.homeTeamId === teamId || final.awayTeamId === teamId)) return "Á quân · Hạng 2 chung cuộc";
    const third = slots.find(s => s.slotType === "THIRD_PLACE");
    if (third?.winnerTeamId === teamId) return "Hạng 3 chung cuộc";
    if (third?.winnerTeamId && (third.homeTeamId === teamId || third.awayTeamId === teamId)) return "Hạng 4 chung cuộc";
    if (tournament.competitionFormat === "ROUND_ROBIN" && meta?.standings?.groups.length === 1) {
      const group = meta?.standings?.groups.find(g => g.complete && !g.rankingIssues?.length && g.standings.some(s => s.teamId === teamId));
      const row = group?.standings.find(s => s.teamId === teamId);
      if (row && !row.rankingIssue) return `Hạng ${row.groupRank} chung cuộc`;
    }
    return "Đã kết thúc hành trình · Chưa có thứ hạng chung cuộc được công bố";
  }
  const unresolved = own.some(s => !s.winnerTeamId && s.status !== "BYE");
  if (own.length && unresolved) return "Đã có suất thi đấu vòng loại trực tiếp";
  const last = [...own].sort((a, b) => b.roundNumber - a.roundNumber)[0];
  if (last?.winnerTeamId && last.winnerTeamId !== teamId) {
    const waiting = slots.some(s => s.homeSourceSlotId === last.id && s.homeSourceOutcome === "LOSER" || s.awaySourceSlotId === last.id && s.awaySourceOutcome === "LOSER");
    if (!waiting && !matches.some(m => ["SCHEDULED", "LINEUP_CONFIRMED", "IN_PROGRESS", "UNSCHEDULED"].includes(m.status))) return "Đã kết thúc hành trình loại trực tiếp";
  }
  const group = meta?.standings?.groups.find(g => g.complete && g.standings.some(row => row.teamId === teamId));
  if (!own.length && group) {
    const officialPlaces = slots.flatMap(slot => [
      { qualification: slot.homeQualification, teamId: slot.homeTeamId },
      { qualification: slot.awayQualification, teamId: slot.awayTeamId },
    ]).filter(place => place.qualification?.groupId === group.groupId);
    if (officialPlaces.length && officialPlaces.every(place => place.teamId)) return "Kết thúc vòng bảng · Không có suất trong vòng loại trực tiếp đã công bố";
  }
  return "Đang tham gia giải";
}
