@echo off
setlocal enabledelayedexpansion
title White-Label Compiler & Packaging Suite

echo.
echo ===================================================================
echo             WHITE-LABEL COMPILER & PACKAGING SUITE
echo ===================================================================
echo.

cd /d "%~dp0.."

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not found in PATH!
    echo Please install Node.js from https://nodejs.org
    echo.
    pause
    exit /b 1
)

echo Starting White-Label Build Engine...
echo.
node "white-label\scripts\build-engine.cjs"

if %errorlevel% equ 0 (
    echo.
    echo [SUCCESS] White-Label Build finished successfully!
    echo Final installer is ready in: white-label\output\
    echo.
) else (
    echo.
    echo [FAILED] An error occurred during the white-label build.
    echo Please review the logs above.
    echo.
)

pause
