@echo off
cd /d "%~dp0"
cd sellerfrontend
if not exist node_modules (
  npm config delete proxy
  npm config delete https-proxy
  npm config set registry https://registry.npmjs.org/
  call npm install
  if errorlevel 1 pause & exit /b 1
)
echo Seller Studio: http://localhost:3001
call node node_modules\next\dist\bin\next dev -p 3001
pause
