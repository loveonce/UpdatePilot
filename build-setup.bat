@echo off
setlocal
cd /d "%~dp0"

echo Stopping any running UpdatePilot.exe...
taskkill /F /IM UpdatePilot.exe >nul 2>&1

echo Building UpdatePilot setup...
call npm.cmd run build:inno

if %errorlevel% neq 0 (
    echo.
    echo Build failed with exit code %errorlevel%.
    pause
    exit /b %errorlevel%
)

echo.
echo Build completed successfully!
echo Output: release\UpdatePilot-Setup.exe
pause
