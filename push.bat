@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo Running pre-push checks...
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

call npm run site:build
if errorlevel 1 (
    echo Build FAILED.
    pause
    exit /b 1
)

git add .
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
