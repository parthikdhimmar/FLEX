@echo off
setlocal
start "FLEX Backend API" cmd /k "cd /d %~dp0backend\FlexAPI && dotnet restore && dotnet run --urls http://localhost:5000"
start "FLEX Customer Frontend" cmd /k "cd /d %~dp0frontend && npm install --registry=https://registry.npmjs.org/ && node node_modules\next\dist\bin\next dev -p 3000"
start "FLEX Seller Frontend" cmd /k "cd /d %~dp0sellerfrontend && npm install --registry=https://registry.npmjs.org/ && node node_modules\next\dist\bin\next dev -p 3001"
timeout /t 5 >nul
start http://localhost:5000/swagger
start http://localhost:3000
start http://localhost:3001
endlocal
