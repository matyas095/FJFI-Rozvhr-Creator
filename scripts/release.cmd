@echo off
rem Runs scripts\release.sh on Windows with Git Bash (part of Git for Windows):
rem   scripts\release.cmd 0.2.0 --dry-run
rem The same arguments as release.sh. (Not WSL's bash: that is another Linux, without this Git login or Node.)
setlocal
set "GITBASH="
for %%P in ("%ProgramFiles%\Git\bin\bash.exe" "%ProgramFiles(x86)%\Git\bin\bash.exe" "%LocalAppData%\Programs\Git\bin\bash.exe") do (
    if not defined GITBASH if exist %%P set "GITBASH=%%~P"
)
if not defined GITBASH (
    rem Git installed elsewhere: bash.exe next to git.exe (...\Git\cmd\git.exe -> ...\Git\bin\bash.exe)
    for /f "delims=" %%G in ('where git 2^>nul') do if not defined GITBASH if exist "%%~dpG..\bin\bash.exe" set "GITBASH=%%~dpG..\bin\bash.exe"
)
if not defined GITBASH (
    echo Git Bash was not found. Install Git for Windows ^(https://git-scm.com/download/win^) or run scripts/release.sh from Git Bash.
    exit /b 1
)
"%GITBASH%" "%~dp0release.sh" %*
exit /b %ERRORLEVEL%
