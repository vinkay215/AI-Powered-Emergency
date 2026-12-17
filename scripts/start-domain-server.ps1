$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$backendRoot = Join-Path $projectRoot 'backend'
$frontendRoot = Join-Path $projectRoot 'frontend'
$runtimeDir = Join-Path $env:LOCALAPPDATA 'TriageFlow\runtime'
New-Item -ItemType Directory -Path $runtimeDir -Force | Out-Null

$mutex = [System.Threading.Mutex]::new($false, 'Local\TriageFlowDomainServer')
if (-not $mutex.WaitOne(0)) { exit 0 }

try {
    function Test-LocalUrl([string]$url) {
        try {
            $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 5
            return $response.StatusCode -ge 200 -and $response.StatusCode -lt 400
        } catch {
            return $false
        }
    }

    function Test-PortListener([int]$port) {
        return [bool](Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue)
    }

    if (-not (Test-LocalUrl 'http://127.0.0.1:8001/health') -and -not (Test-PortListener 8001)) {
        $python = Join-Path $backendRoot '.venv\Scripts\python.exe'
        if (-not (Test-Path $python)) { throw "Missing backend Python environment: $python" }
        Start-Process -FilePath $python `
            -ArgumentList @('-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8001') `
            -WorkingDirectory $backendRoot -WindowStyle Hidden `
            -RedirectStandardOutput (Join-Path $runtimeDir 'backend.out.log') `
            -RedirectStandardError (Join-Path $runtimeDir 'backend.err.log') | Out-Null
    }

    if (-not (Test-LocalUrl 'http://127.0.0.1:3001/dang-nhap') -and -not (Test-PortListener 3001)) {
        $node = (Get-Command node.exe -ErrorAction Stop).Source
        $entry = Join-Path $frontendRoot 'scripts\start-production.mjs'
        $buildDir = '.next'
        if (Select-String -Path (Join-Path $frontendRoot '.env.local') -Pattern '^E2E_FRONTEND_MODE=verification$' -Quiet -ErrorAction SilentlyContinue) {
            $buildDir = '.next-verification'
        }
        if (-not (Test-Path (Join-Path $frontendRoot "$buildDir\standalone\server.js"))) {
            throw 'Missing frontend production build. Run pnpm build in frontend first.'
        }
        # The scheduled task has no interactive shell variables; bind the
        # public origin to the port configured in Cloudflare Tunnel.
        $env:PORT = '3001'
        $env:HOSTNAME = '127.0.0.1'
        $env:E2E_FRONTEND_MODE = if ($buildDir -eq '.next-verification') { 'verification' } else { '' }
        Start-Process -FilePath $node -ArgumentList @($entry) `
            -WorkingDirectory $frontendRoot -WindowStyle Hidden `
            -RedirectStandardOutput (Join-Path $runtimeDir 'frontend.out.log') `
            -RedirectStandardError (Join-Path $runtimeDir 'frontend.err.log') | Out-Null
    }
} finally {
    $mutex.ReleaseMutex()
    $mutex.Dispose()
}
