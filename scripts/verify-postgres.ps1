param([string]$PostgresBin = 'C:\Program Files\PostgreSQL\16\bin')
$ErrorActionPreference = 'Stop'
$taskRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$taskData = Join-Path $taskRoot ('data\pg-test-' + [guid]::NewGuid().ToString('N'))
if (-not $taskData.StartsWith((Join-Path $taskRoot 'data') + [IO.Path]::DirectorySeparatorChar)) { throw 'Invalid test target' }
$taskPort = 55439
New-Item -ItemType Directory -Path $taskData | Out-Null
$started = $false
$taskSavedEnvironment = @{}
foreach ($taskName in @('DATABASE_URL', 'ENVIRONMENT', 'SEED_DEMO', 'AI_ENABLED')) {
    $taskSavedEnvironment[$taskName] = [Environment]::GetEnvironmentVariable($taskName, 'Process')
}
try {
    & "$PostgresBin\initdb.exe" -D $taskData -U triageflow_test -A trust --encoding=UTF8 --locale=C
    if ($LASTEXITCODE -ne 0) { throw 'initdb failed' }
    & "$PostgresBin\pg_ctl.exe" -D $taskData -l (Join-Path $taskData 'server.log') -o "-p $taskPort -h 127.0.0.1" -w start
    if ($LASTEXITCODE -ne 0) { throw 'Postgres start failed' }
    $started = $true
    & "$PostgresBin\createdb.exe" -h 127.0.0.1 -p $taskPort -U triageflow_test triageflow_test
    if ($LASTEXITCODE -ne 0) { throw 'createdb failed' }
    $env:DATABASE_URL = "postgresql+psycopg://triageflow_test@127.0.0.1:$taskPort/triageflow_test"
    $env:ENVIRONMENT = 'test'
    $env:SEED_DEMO = 'true'
    $env:AI_ENABLED = 'true'
    Push-Location (Join-Path $taskRoot 'backend')
    try {
        python -m alembic upgrade head
        if ($LASTEXITCODE -ne 0) { throw 'Migration failed' }
        python -m alembic check
        if ($LASTEXITCODE -ne 0) { throw 'Schema drift detected' }
        python -m pytest tests/test_postgres.py -q
        if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL tests failed' }
    } finally { Pop-Location }
} finally {
    if ($started) { & "$PostgresBin\pg_ctl.exe" -D $taskData -m fast -w stop }
    foreach ($taskName in $taskSavedEnvironment.Keys) {
        [Environment]::SetEnvironmentVariable($taskName, $taskSavedEnvironment[$taskName], 'Process')
    }
    Write-Output "Temporary PostgreSQL data retained for review: $taskData"
}
