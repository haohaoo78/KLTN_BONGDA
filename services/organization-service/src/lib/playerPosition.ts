const supportedPositions = ["GK", "DEF", "MID", "FWD"] as const;

export function joinRequestPosition(value: unknown) {
  const position = typeof value === "string" ? value.trim().toUpperCase() : "";
  return supportedPositions.find(code => code === position) ?? null;
}
