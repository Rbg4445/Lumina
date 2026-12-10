$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location -LiteralPath $root

Write-Host "=== 0. Auto-Incrementing Version ===" -ForegroundColor Cyan
node .\increment_version.cjs

Write-Host "=== 1. Vite Build ===" -ForegroundColor Cyan
npx vite build

Write-Host "=== 2. Electron Portable Build ===" -ForegroundColor Cyan
npx electron-builder --win dir

Write-Host "=== 3. Bootstrapper Installer ===" -ForegroundColor Cyan
& ".\bootstrapper\Build-Bootstrapper.ps1"

Write-Host "=== Done! Installer: dist-electron\Lumina_Setup.exe ===" -ForegroundColor Green
