export function officialFixtureRoundLabel(input: {
  stage: "GROUP" | "KNOCKOUT";
  round?: string | null;
  roundNumber?: number | null;
  groupName?: string;
  leg?: number | null;
  slotType?: string;
  knockoutRoundCount?: number;
}): string {
  const roundNumber = input.roundNumber ?? Number([...((input.round ?? "").matchAll(/vòng\s+(\d+)/gi))].at(-1)?.[1] ?? 0);
  if (input.stage === "GROUP") {
    const groupName = input.groupName?.trim();
    const groupLabel = groupName ? (/^bảng\s/i.test(groupName) ? groupName : `Bảng ${groupName}`) : "";
    return [groupLabel, roundNumber > 0 ? `Vòng ${roundNumber}` : "Vòng bảng", input.leg === 2 ? "Lượt 2" : ""].filter(Boolean).join(" · ");
  }
  if (input.slotType === "THIRD_PLACE" || /hạng\s*(?:ba|3)/i.test(input.round ?? "")) return "Tranh hạng ba";
  const remaining = (input.knockoutRoundCount ?? 0) - roundNumber;
  if (roundNumber > 0 && (input.knockoutRoundCount ?? 0) >= roundNumber) {
    if (remaining === 0) return "Chung kết";
    if (remaining === 1) return "Bán kết";
    if (remaining === 2) return "Tứ kết";
    return `Vòng ${2 ** (remaining + 1)} đội`;
  }
  const knownLabel = (input.round ?? "").match(/chung kết|bán kết|tứ kết/i)?.[0];
  return knownLabel ?? (roundNumber > 0 ? `Vòng ${roundNumber}` : "Vòng loại trực tiếp");
}
