param(
  [switch]$PrepareOnly,
  [string]$ResumeRun = '',
  [string]$ConfirmReset = '',
  [switch]$RebuildMatch,
  [switch]$SkipBuild,
  [switch]$VerifyOnly
)
$ErrorActionPreference = 'Stop'
# Default fresh runs deliberately recreate business data without database/volume
# backups. The exact project/run confirmation and target/schema guards remain.
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCommand) { $nodeCommand = Get-Command (Join-Path $env:ProgramFiles 'nodejs/node.exe') -ErrorAction SilentlyContinue }
if (-not $nodeCommand) { throw 'Install Node.js 20+ and reopen PowerShell.' }
$dockerCommand = Get-Command docker -ErrorAction SilentlyContinue
if (-not $dockerCommand -and $env:LOCALAPPDATA) { $dockerCommand = Get-Command (Join-Path $env:LOCALAPPDATA 'Programs/DockerDesktop/resources/bin/docker.exe') -ErrorAction SilentlyContinue }
if (-not $dockerCommand -and $env:ProgramFiles) { $dockerCommand = Get-Command (Join-Path $env:ProgramFiles 'Docker/Docker/resources/bin/docker.exe') -ErrorAction SilentlyContinue }
if (-not $dockerCommand) { throw 'Docker Compose V2 must be installed and available.' }
$previousDockerBinary = $env:DOCKER_BINARY
$env:DOCKER_BINARY = $dockerCommand.Source
function Invoke-SetupDocker {
  param([string[]]$DockerArguments)
  $savedPreference = $ErrorActionPreference
  $commandExit = -1
  try { $ErrorActionPreference = 'Continue'; & $dockerCommand.Source @DockerArguments 2>&1 | Out-Null; $commandExit = $LASTEXITCODE } catch { throw 'Docker command failed; output suppressed to protect runtime configuration.' } finally { $ErrorActionPreference = $savedPreference }
  if ($commandExit -ne 0) { throw 'Docker command failed; no reset has been authorized by this command.' }
}
Push-Location $projectRoot
try {
  if ($RebuildMatch -and (-not $ResumeRun -or $PrepareOnly -or $VerifyOnly)) { throw '-RebuildMatch requires -ResumeRun and cannot be combined with -PrepareOnly or -VerifyOnly.' }
  if ($SkipBuild -and ($ResumeRun -or $VerifyOnly -or $RebuildMatch)) { throw '-SkipBuild is for a new setup with existing local images. Resume already skips the initial build.' }
  if (-not (Test-Path -LiteralPath '.env')) { Copy-Item -LiteralPath '.env.example' -Destination '.env' }
  if (-not (Test-Path -LiteralPath 'services/auth-service/node_modules/pg')) {
    & corepack pnpm install --frozen-lockfile
    if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed.' }
  }
  if (-not $ResumeRun -and -not $VerifyOnly) {
    $bootstrapOutput = & $nodeCommand.Source scripts/system-test-data/bootstrap.cjs
    if ($LASTEXITCODE -ne 0) { throw 'Current runtime inspection failed before reset.' }
    $bootstrapLine = $bootstrapOutput | Where-Object { $_ -like 'BOOTSTRAP_CONFIG *' } | Select-Object -Last 1
    if (-not $bootstrapLine) { throw 'Current runtime inspection returned no plan.' }
    $bootstrapFile = $bootstrapLine.Substring(17)
    $composeArguments = @('-f','docker-compose.yml')
    if ($bootstrapFile -ne 'NONE') { $composeArguments += @('-f',$bootstrapFile) }
    Write-Host 'Checking Compose configuration...'
    Invoke-SetupDocker -DockerArguments (@('compose') + $composeArguments + @('--profile','apps','config','--quiet'))
    if ($SkipBuild) {
      Write-Host 'Reusing local images (-SkipBuild). Source changes will not be built.'
      $requiredImages = & $dockerCommand.Source (@('compose') + $composeArguments + @('--profile','apps','config','--images'))
      if ($LASTEXITCODE -ne 0) { throw 'Could not determine required local images.' }
      foreach ($requiredImage in ($requiredImages | Sort-Object -Unique)) {
        Invoke-SetupDocker -DockerArguments @('image','inspect',$requiredImage)
      }
    } else {
      Write-Host 'Building the five services, gateway and web...'
      Invoke-SetupDocker -DockerArguments (@('compose') + $composeArguments + @('--profile','apps','build'))
    }
    Write-Host 'Starting PostgreSQL/Redis and waiting for health...'
    Invoke-SetupDocker -DockerArguments (@('compose') + $composeArguments + @('up','-d','--wait','postgres','redis'))
    foreach ($job in @('auth-migrate','organization-migrate','tournament-migrate','match-migrate','notification-migrate')) {
      Write-Host "Checking migration: $job"
      Invoke-SetupDocker -DockerArguments (@('compose') + $composeArguments + @('--profile','apps','run','--rm','--no-deps',$job))
    }
    Write-Host 'Starting the official applications and waiting for health...'
    # Explicit recreation applies the images just built even when Compose's
    # cached build/image metadata still matches an existing container. Runtime
    # environments came from bootstrap; infrastructure and migration jobs are
    # already healthy/finished and are not recreated here.
    Invoke-SetupDocker -DockerArguments (@('compose') + $composeArguments + @('--profile','apps','up','-d','--no-build','--no-deps','--force-recreate','--wait','auth-service','organization-service','tournament-service','match-service','notification-service','api-gateway','web-client'))
  }
  $arguments = @('scripts/system-test-data/main.cjs')
  if ($PrepareOnly) { $arguments += '--prepare' } elseif (-not $VerifyOnly) { $arguments += '--execute' }
  if ($ResumeRun) { $arguments += @('--resume',$ResumeRun) }
  if ($RebuildMatch) { $arguments += '--rebuild-match' }
  if ($ConfirmReset) { $arguments += @('--confirm',$ConfirmReset) }
  if ($VerifyOnly) { $arguments += '--verify-only' }
  & $nodeCommand.Source @arguments
  if ($LASTEXITCODE -ne 0) { throw 'Official seed stopped. Read OFFICIAL_DEMO_SEED_REPORT.md and the private run state; do not reset again silently.' }
} finally {
  Pop-Location
  $env:DOCKER_BINARY = $previousDockerBinary
}
