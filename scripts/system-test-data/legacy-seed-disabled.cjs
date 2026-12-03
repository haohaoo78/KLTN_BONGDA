"use strict";

// Retired entrypoints must never redirect into a destructive reset automatically.
const entrypoint = process.argv[2] || "legacy seed command";
process.stderr.write([
  `[SÂN CỎ] ${entrypoint} has been retired. No seed or reset was started.`,
  "Use scripts/test-seeds/Reset-OfficialSystemTestData.ps1 as the single supported entrypoint.",
  "Run without -Execute to review the design. Use -Execute only for an explicitly intended reset of the official development data.",
  "Existing backend seed sources and opt-in Compose profiles remain archived; they are not invoked by this command or normal application startup.",
  "",
].join("\n"));
process.exitCode = 1;
