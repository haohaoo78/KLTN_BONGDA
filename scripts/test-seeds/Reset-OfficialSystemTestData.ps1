param(
  [switch]$Execute,
  [string]$ResumeRun = "",
  [switch]$RecoverRuntime,
  [switch]$VerifyOnly
)
$ErrorActionPreference = "Stop"
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot "../.."))
Push-Location $projectRoot
try {
  $arguments = @("scripts/system-test-data/main.cjs")
  if ($Execute) { $arguments += "--execute" }
  if ($ResumeRun) { $arguments += @("--resume", $ResumeRun) }
  if ($RecoverRuntime) { $arguments += "--recover-runtime" }
  if ($VerifyOnly) { $arguments += "--verify-only" }
  & node @arguments
  if ($LASTEXITCODE -ne 0) { throw "Official system test-data command stopped. Read its verification report and private run state; do not reset again automatically." }
} finally { Pop-Location }
