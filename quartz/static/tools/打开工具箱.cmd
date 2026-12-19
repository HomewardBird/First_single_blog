@echo off
setlocal
cd /d "%~dp0..\..\.."

curl -s -o nul --max-time 1 http://127.0.0.1:4173/static/tools/cover-crop.html
if not errorlevel 1 goto open

powershell -NoProfile -Command "Start-Process -FilePath node -ArgumentList 'tests/visual/serve.mjs' -WorkingDirectory '%CD%' -WindowStyle Hidden"

for /L %%i in (1,1,20) do (
  curl -s -o nul --max-time 1 http://127.0.0.1:4173/static/tools/cover-crop.html
  if not errorlevel 1 goto open
  ping -n 2 127.0.0.1 >nul
)
echo Local server failed to start. Run "node tests/visual/serve.mjs" in the repo root to check.
pause
exit /b 1

:open
start "" "http://127.0.0.1:4173/static/tools/cover-crop.html"
exit /b 0
