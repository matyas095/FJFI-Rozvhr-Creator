# Runs scripts/release.sh on Windows from PowerShell, with Git Bash (part of Git for Windows):
#   .\scripts\release.ps1 0.2.0 --dry-run
#   .\scripts\release.ps1 0.2.0 --sign
# The same arguments as release.sh. (Not WSL's bash: that is another Linux, without this Git login or Node.)
# If PowerShell refuses to run scripts: powershell -ExecutionPolicy Bypass -File scripts\release.ps1 0.2.0 --dry-run
# (or use scripts\release.cmd, which needs no policy change).
$ErrorActionPreference = 'Stop'

$candidates = @(
    (Join-Path $env:ProgramFiles 'Git\bin\bash.exe'),
    (Join-Path ${env:ProgramFiles(x86)} 'Git\bin\bash.exe'),
    (Join-Path $env:LocalAppData 'Programs\Git\bin\bash.exe')
)
# Git installed elsewhere: bash.exe next to git.exe (...\Git\cmd\git.exe -> ...\Git\bin\bash.exe)
$git = Get-Command git -ErrorAction SilentlyContinue
if ($git) { $candidates += (Join-Path (Split-Path (Split-Path $git.Source)) 'bin\bash.exe') }

$gitBash = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if (-not $gitBash) {
    Write-Error 'Git Bash was not found. Install Git for Windows (https://git-scm.com/download/win) or run scripts/release.sh from Git Bash.'
    exit 1
}

& $gitBash (Join-Path $PSScriptRoot 'release.sh') @args
exit $LASTEXITCODE
