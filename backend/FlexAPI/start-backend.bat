@echo off
cd /d %~dp0
dotnet clean
dotnet restore
dotnet build
if %errorlevel% equ 0 dotnet run --urls http://localhost:5000
pause
