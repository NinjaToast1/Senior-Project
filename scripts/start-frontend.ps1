# Starts the Vite dev server for the frontend.
$root = Split-Path -Parent $PSScriptRoot
Set-Location (Join-Path $root "frontend")

if (-not (Test-Path "node_modules")) {
    Write-Host "No node_modules found. Installing dependencies first..." -ForegroundColor Yellow
    npm install
}

npm run dev
