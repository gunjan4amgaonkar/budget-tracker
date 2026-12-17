# One command to set up and run the whole Budget Tracker (backend + frontend).
#
#   .\run.ps1            one server on http://127.0.0.1:8000  (Django also serves the built React app)
#   .\run.ps1 -Dev       two servers with hot reload: app on http://localhost:5173, API on :8000
#   .\run.ps1 -Rebuild   reinstall packages and rebuild the frontend from scratch
#
# If Windows blocks the script, use:  powershell -ExecutionPolicy Bypass -File .\run.ps1
param(
    [switch]$Dev,
    [switch]$Rebuild
)

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$backend = Join-Path $root "backend"
$frontend = Join-Path $root "frontend"
$venvPython = Join-Path $backend "venv\Scripts\python.exe"

function Step($text) { Write-Host "`n==> $text" -ForegroundColor Green }

function Run($exe, $arguments, $dir) {
    Push-Location $dir
    try {
        & $exe @arguments
        if ($LASTEXITCODE -ne 0) { throw "'$exe $($arguments -join ' ')' failed (exit code $LASTEXITCODE)" }
    }
    finally { Pop-Location }
}

foreach ($tool in @("python", "node", "npm")) {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
        throw "'$tool' was not found. Install Python 3.11+ and Node 20+ first, then open a new terminal."
    }
}

# ---- backend packages ----
if (-not (Test-Path $venvPython)) {
    Step "Creating Python virtual environment"
    Run "python" @("-m", "venv", "venv") $backend
}
$stamp = Join-Path $backend "venv\requirements.hash"
$hash = (Get-FileHash (Join-Path $backend "requirements.txt")).Hash
if ($Rebuild -or -not (Test-Path $stamp) -or ((Get-Content $stamp -Raw).Trim() -ne $hash)) {
    Step "Installing backend packages (first run takes a few minutes)"
    Run $venvPython @("-m", "pip", "install", "-r", "requirements.txt") $backend
    Set-Content -Path $stamp -Value $hash
}

# ---- database ----
Step "Preparing the database"
Run $venvPython @("manage.py", "makemigrations", "tracker", "--noinput") $backend
Run $venvPython @("manage.py", "migrate", "--noinput") $backend

# ---- frontend packages ----
if ($Rebuild -or -not (Test-Path (Join-Path $frontend "node_modules"))) {
    Step "Installing frontend packages"
    Run "npm" @("install") $frontend
}

if ($Dev) {
    Step "Starting the frontend dev server in a new window (http://localhost:5173)"
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$frontend'; npm run dev"
    $url = "http://localhost:5173"
}
else {
    # Build the React app only when it is missing or older than the source files.
    $index = Join-Path $frontend "dist\index.html"
    $needBuild = $Rebuild -or -not (Test-Path $index)
    if (-not $needBuild) {
        $sources = @(Get-ChildItem (Join-Path $frontend "src") -Recurse -File) +
                   (Get-Item (Join-Path $frontend "index.html")) + (Get-Item (Join-Path $frontend "package.json"))
        $newest = ($sources | Measure-Object -Property LastWriteTime -Maximum).Maximum
        $needBuild = $newest -gt (Get-Item $index).LastWriteTime
    }
    if ($needBuild) {
        Step "Building the frontend"
        Run "npm" @("run", "build") $frontend
    }
    $url = "http://127.0.0.1:8000"
}

Step "Starting the app at $url   (press Ctrl+C to stop)"
Start-Process powershell -WindowStyle Hidden -ArgumentList "-Command", "Start-Sleep -Seconds 5; Start-Process '$url'"
Push-Location $backend
try { & $venvPython manage.py runserver 8000 }
finally { Pop-Location }
