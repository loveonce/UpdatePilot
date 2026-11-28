@echo off
setlocal
cd /d "%~dp0"

echo Stopping any running UpdatePilot.exe...
taskkill /F /IM UpdatePilot.exe >nul 2>&1

echo Building UpdatePilot .exe (unpacked)...
call npm.cmd run build && call npx.cmd electron-builder --dir

if %errorlevel% neq 0 (
    echo.
    echo Build failed with exit code %errorlevel%.
    pause
    exit /b %errorlevel%
)

echo.
echo .exe updated successfully!
echo Output: release\win-unpacked\UpdatePilot.exe
pause
