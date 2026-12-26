@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

if /I "%~1"=="--help" (
    echo Usage: push.bat [--full]
    echo Default: skip local tests, dependency audit, and build.
    echo Use --full to run the complete validation suite before pushing.
    exit /b 0
)

node scripts/name-posts.mjs --write
if errorlevel 1 (
    echo URL naming failed.
    pause
    exit /b 1
)

if /I "%~1"=="--full" (
    echo Running full validation suite...
    call npm run site:build
    if errorlevel 1 (
        echo Build FAILED.
        pause
        exit /b 1
    )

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

    call npm audit --omit=dev
    if errorlevel 1 (
        echo Dependency audit FAILED.
        pause
        exit /b 1
    )

    rem Validation may regenerate files. Stage only after it has succeeded.
) else (
    echo Skipping local tests, audit, and build. Use --full to run them.
)

git add -A
if errorlevel 1 (
    echo Failed to stage changes.
    pause
    exit /b 1
)

if /I "%~1"=="--full" (
    git diff --cached --check
    if errorlevel 1 (
        echo Staged diff check FAILED.
        pause
        exit /b 1
    )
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
