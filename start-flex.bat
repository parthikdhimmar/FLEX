@echo off
cd /d "%~dp0"
cd frontend
if not exist node_modules (
  npm config delete proxy
  npm config delete https-proxy
  npm config set registry https://registry.npmjs.org/
  call npm install
  if errorlevel 1 pause & exit /b 1
)
echo Customer storefront: http://localhost:3000
call node node_modules\next\dist\bin\next dev -p 3000
pause
