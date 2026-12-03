param(
  [Parameter(Mandatory = $true, Position = 0)]
  [ValidateSet("on", "off")]
  [string]$Mode
)

$ErrorActionPreference = "Stop"
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot ".."))
function Resolve-DemoExecutable([string]$Name, [string]$Override, [string[]]$Candidates) {
  if ($Override) {
    if (-not (Test-Path -LiteralPath $Override -PathType Leaf)) { throw "$Name override does not point to an executable file." }
    return [IO.Path]::GetFullPath($Override)
  }
  $command = Get-Command $Name -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($command) { return $command.Source }
  foreach ($candidate in $Candidates) {
    if ($candidate -and (Test-Path -LiteralPath $candidate -PathType Leaf)) { return [IO.Path]::GetFullPath($candidate) }
  }
  throw "$Name is unavailable. Install it or add its executable to PATH."
}
$nodeCandidates = @()
$dockerCandidates = @()
if ($env:ProgramFiles) {
  $nodeCandidates += (Join-Path $env:ProgramFiles "nodejs/node.exe")
  $dockerCandidates += (Join-Path $env:ProgramFiles "Docker/Docker/resources/bin/docker.exe")
}
if ($env:LOCALAPPDATA) {
  $nodeCandidates += (Join-Path $env:LOCALAPPDATA "Programs/nodejs/node.exe")
  $dockerCandidates += (Join-Path $env:LOCALAPPDATA "Programs/DockerDesktop/resources/bin/docker.exe")
}
$nodeExecutable = Resolve-DemoExecutable "node" $env:NODE_BINARY $nodeCandidates
$dockerExecutable = Resolve-DemoExecutable "docker" $env:DOCKER_BINARY $dockerCandidates
$previousDocker = $env:DOCKER_BINARY
Push-Location $projectRoot
try {
  $env:DOCKER_BINARY = $dockerExecutable
  & $nodeExecutable (Join-Path $PSScriptRoot "demo-control.cjs") $Mode
  if ($LASTEXITCODE -ne 0) { throw "Demo configuration was not applied successfully. See the error above; no reset was performed." }
} finally {
  $env:DOCKER_BINARY = $previousDocker
  Pop-Location
}
