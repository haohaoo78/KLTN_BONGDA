param(
  [switch]$SkipBuild,
  [switch]$PrepareOnly,
  [switch]$VerifyOnly,
  [string]$ConfirmReset = '',
  [string]$ResumeRun = ''
)

$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$node = Get-Command node -ErrorAction Stop
Push-Location $projectRoot
try {
  $arguments = @('scripts/data-mode.cjs')
  if ($PrepareOnly) { $arguments += 'inventory' }
  elseif ($VerifyOnly) { $arguments += 'verify-fixture' }
  else { $arguments += 'setup' }
  if ($SkipBuild) { $arguments += '--skip-build' }
  if ($ConfirmReset) { $arguments += @('--confirm', $ConfirmReset) }
  if ($ResumeRun) { $arguments += @('--resume', $ResumeRun) }
  & $node.Source @arguments
  if ($LASTEXITCODE -ne 0) { throw 'Demo setup stopped. Use the managed status and recovery commands; never rerun a legacy reset.' }
} finally {
  Pop-Location
}
