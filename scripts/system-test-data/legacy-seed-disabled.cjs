"use strict";

// Retired entrypoints must never redirect into a destructive reset automatically.
const entrypoint = process.argv[2] || "legacy seed command";
process.stderr.write([
  `[SÂN CỎ] ${entrypoint} has been retired. No seed or reset was started.`,
  "Use scripts/demo-setup.ps1 as the single supported reset/seed entrypoint.",
  "Use -PrepareOnly to create a backup and review scope. Reset requires confirmation for the exact project/run.",
  "Existing backend seed sources and opt-in Compose profiles remain archived; they are not invoked by this command or normal application startup.",
  "",
].join("\n"));
process.exitCode = 1;
