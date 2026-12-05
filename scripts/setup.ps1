#Requires -Version 5.1
<#
  One-time development setup for Windows.
  Installs npm workspaces, creates the AI-service venv, and creates
  .env files from their examples (without overwriting existing ones).
#>

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot   # repo root (parent of scripts/)

function Assert-Command([string]$name, [string]$hint) {
    if (-not (Get-Command $name -ErrorAction SilentlyContinue)) {
        Write-Host "ERROR: '$name' not found. $hint" -ForegroundColor Red
        exit 1
    }
}

function Copy-EnvIfMissing([string]$example, [string]$target) {
    if (-not (Test-Path $target)) {
        Copy-Item $example $target
        Write-Host "  created $target"
    } else {
        Write-Host "  kept existing $target"
    }
}

Write-Host "==> Checking prerequisites..." -ForegroundColor Cyan
Assert-Command node  "Install Node.js 20+ from https://nodejs.org"
Assert-Command npm   "npm ships with Node.js"
$python = $null
foreach ($candidate in @('python', 'py')) {
    if (Get-Command $candidate -ErrorAction SilentlyContinue) { $python = $candidate; break }
}
if (-not $python) {
    Write-Host "ERROR: Python not found. Install Python 3.10+ from https://python.org" -ForegroundColor Red
    exit 1
}
Write-Host "  node:  $(node --version)"
Write-Host "  $python:  (& $python --version 2>&1)"
if (Get-Command docker -ErrorAction SilentlyContinue) {
    Write-Host "  docker: $(docker --version)"
} else {
    Write-Host "  WARNING: Docker not found — PostgreSQL will need a local install instead." -ForegroundColor Yellow
}

Write-Host "==> Installing npm workspace dependencies (this may take a minute)..." -ForegroundColor Cyan
Push-Location $root
npm install
Pop-Location

Write-Host "==> Setting up the Python AI service venv..." -ForegroundColor Cyan
$aiDir = Join-Path $root 'apps\ai-service'
$venvDir = Join-Path $aiDir '.venv'
if (-not (Test-Path $venvDir)) {
    & $python -m venv $venvDir
}
$venvPython = Join-Path $venvDir 'Scripts\python.exe'
& $venvPython -m pip install --upgrade pip | Out-Null
& $venvPython -m pip install -r (Join-Path $aiDir 'requirements.txt')

Write-Host "==> Creating .env files from examples..." -ForegroundColor Cyan
Copy-EnvIfMissing (Join-Path $root '.env.example')                        (Join-Path $root '.env')
Copy-EnvIfMissing (Join-Path $root 'apps\api\.env.example')               (Join-Path $root 'apps\api\.env')
Copy-EnvIfMissing (Join-Path $root 'apps\web\.env.example')               (Join-Path $root 'apps\web\.env.local')
Copy-EnvIfMissing (Join-Path $root 'apps\ai-service\.env.example')        (Join-Path $root 'apps\ai-service\.env')

Write-Host ""
Write-Host "Setup complete. Next steps:" -ForegroundColor Green
Write-Host "  1. docker compose up -d postgres"
Write-Host "  2. npm run db:migrate -w @recruit/api"
Write-Host "  3. npm run db:seed -w @recruit/api"
Write-Host "  4. npm run dev        # starts web (3000), api (4000), ai (8000)"
