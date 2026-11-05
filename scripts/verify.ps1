param([switch]$SkipBrowser)
$ErrorActionPreference = 'Stop'
$taskRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
Push-Location (Join-Path $taskRoot 'backend')
try {
    python -m ruff check app tests migrations
    if ($LASTEXITCODE -ne 0) { throw 'Backend lint failed' }
    python -m ruff format --check app tests migrations
    if ($LASTEXITCODE -ne 0) { throw 'Backend format check failed' }
    python -m pytest -q
    if ($LASTEXITCODE -ne 0) { throw 'Backend tests failed' }
} finally { Pop-Location }
Push-Location (Join-Path $taskRoot 'frontend')
try {
    pnpm lint
    if ($LASTEXITCODE -ne 0) { throw 'Frontend lint failed' }
    pnpm check-types
    if ($LASTEXITCODE -ne 0) { throw 'Frontend typecheck failed' }
    pnpm build
    if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed' }
    if (-not $SkipBrowser) {
        pnpm test:e2e
        if ($LASTEXITCODE -ne 0) { throw 'Browser tests failed' }
    }
} finally { Pop-Location }
