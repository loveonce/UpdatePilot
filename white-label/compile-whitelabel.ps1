<#
.SYNOPSIS
    1-Click White-Label Build and Installer Compiler
.DESCRIPTION
    Reads brand-config.json, copies white-label assets, builds the application,
    and produces the final branded Inno Setup installer directly into white-label\output\
#>

[CmdletBinding()]
param()

$Host.UI.RawUI.WindowTitle = "White-Label Compiler & Packaging Suite"
$scriptDir = $PSScriptRoot
$projectRoot = Split-Path -Parent $scriptDir

Write-Host ""
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host "             WHITE-LABEL COMPILER & PACKAGING SUITE" -ForegroundColor Yellow
Write-Host "===================================================================" -ForegroundColor Cyan
Write-Host ""

Set-Location $projectRoot

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] Node.js is not found in PATH! Please install Node.js." -ForegroundColor Red
    Pause
    exit 1
}

$buildEngine = Join-Path $scriptDir "scripts\build-engine.cjs"

if (-not (Test-Path $buildEngine)) {
    Write-Host "[ERROR] Build engine not found at $buildEngine" -ForegroundColor Red
    Pause
    exit 1
}

Write-Host "Executing White-Label Build Engine..." -ForegroundColor Green
Write-Host ""

& node $buildEngine

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "[SUCCESS] White-Label Build completed successfully!" -ForegroundColor Green
    Write-Host "Check your final installer in: white-label\output\" -ForegroundColor Cyan
    Write-Host ""
} else {
    Write-Host ""
    Write-Host "[FAILED] Build process encountered an error (Exit Code: $LASTEXITCODE)." -ForegroundColor Red
    Write-Host ""
}

Write-Host "Press any key to close..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
