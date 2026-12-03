param([switch]$Execute,[string]$ResumeRun='',[switch]$RecoverRuntime,[switch]$VerifyOnly)
# Retired deliberately: an old option must never turn into a new destructive run.
throw 'Legacy official-900 entrypoint retired. No operation was performed. Use .\scripts\demo-setup.ps1 (or -PrepareOnly to review backup scope), and .\scripts\demo.ps1 on|off.'
