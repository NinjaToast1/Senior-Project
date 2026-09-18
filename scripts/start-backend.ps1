# Starts the FastAPI backend with auto-reload.
$root = Split-Path -Parent $PSScriptRoot
$venvActivate = Join-Path $root "venv\Scripts\Activate.ps1"

if (-not (Test-Path $venvActivate)) {
    Write-Host "No venv found at '$root\venv'. Create one first:" -ForegroundColor Yellow
    Write-Host "  python -m venv venv" -ForegroundColor Yellow
    Write-Host "  .\venv\Scripts\Activate.ps1" -ForegroundColor Yellow
    Write-Host "  pip install -r backend\requirements.txt" -ForegroundColor Yellow
    exit 1
}

& $venvActivate
Set-Location (Join-Path $root "backend")
uvicorn main:app --reload
