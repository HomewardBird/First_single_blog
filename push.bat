@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

if /I "%~1"=="--help" (
    echo Usage: push.bat [--full]
    echo Content-only changes skip local typecheck, tests, audit, and build.
    echo Use --full to run the complete validation suite before pushing.
    exit /b 0
)

git add -A
if errorlevel 1 (
    echo Failed to stage changes.
    pause
    exit /b 1
)

git diff --cached --check
if errorlevel 1 (
    echo Staged diff check FAILED.
    pause
    exit /b 1
)

set "RUN_SOURCE_CHECKS="
set "RUN_BUILD="
set "RUN_AUDIT="

if /I "%~1"=="--full" (
    set "RUN_SOURCE_CHECKS=1"
    set "RUN_BUILD=1"
    set "RUN_AUDIT=1"
) else (
    git diff --cached --name-only | findstr /I /R /C:"^quartz/" /C:"^scripts/" /C:"^plugins/" /C:"^quartz[.]ts$" /C:"^tsconfig[.]json$" /C:"^package[.]json$" /C:"^package-lock[.]json$" >nul
    if not errorlevel 1 set "RUN_SOURCE_CHECKS=1"

    git diff --cached --name-only | findstr /I /R /C:"^quartz[.]config[.]yaml$" /C:"^quartz[.]lock[.]json$" >nul
    if not errorlevel 1 set "RUN_BUILD=1"

    git diff --cached --name-only | findstr /I /R /C:"^package[.]json$" /C:"^package-lock[.]json$" >nul
    if not errorlevel 1 set "RUN_AUDIT=1"

    if defined RUN_SOURCE_CHECKS set "RUN_BUILD=1"
)

if defined RUN_SOURCE_CHECKS (
    echo Source changes detected: running typecheck and tests...
    call npx tsc --noEmit
    if errorlevel 1 (
        echo TypeScript check FAILED.
        pause
        exit /b 1
    )

    call npm test
    if errorlevel 1 (
        echo Tests FAILED.
        pause
        exit /b 1
    )
)

if defined RUN_AUDIT (
    echo Dependency manifest changes detected: running audit...
    call npm audit --omit=dev
    if errorlevel 1 (
        echo Dependency audit FAILED.
        pause
        exit /b 1
    )
)

if defined RUN_BUILD (
    echo Build-affecting changes detected: running site build...
    call npm run site:build
    if errorlevel 1 (
        echo Build FAILED.
        pause
        exit /b 1
    )
)

git diff --cached --name-only | findstr /I /R /C:"^content/_headers$" >nul
if not errorlevel 1 (
    echo Header changes detected: running header tests...
    call npx tsx --test scripts/headers.test.ts
    if errorlevel 1 (
        echo Header tests FAILED.
        pause
        exit /b 1
    )
)

git add -A
if errorlevel 1 (
    echo Failed to stage generated changes.
    pause
    exit /b 1
)

git diff --cached --check
if errorlevel 1 (
    echo Staged diff check FAILED after build.
    pause
    exit /b 1
)

if not defined RUN_SOURCE_CHECKS if not defined RUN_BUILD if not defined RUN_AUDIT (
    echo Content-only change: skipped local full checks. GitHub CI will validate after push.
)

git diff --cached --quiet
if errorlevel 1 (
    git commit -m "update blog"
) else (
    echo Nothing to commit.
)

git push origin HEAD:release-ver
if errorlevel 1 (
    echo.
    echo Upload FAILED. Check network or proxy settings.
    pause
    exit /b 1
)

echo.
echo Upload complete!
pause
