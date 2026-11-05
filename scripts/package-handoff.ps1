$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$taskRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$taskDestination = Join-Path $taskRoot 'dist'
New-Item -ItemType Directory -Path $taskDestination -Force | Out-Null
$taskZipPath = Join-Path $taskDestination ('TriageFlow-ED-source-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.zip')
$rootFiles = @('README.md', '.gitignore', '.dockerignore', '.env.example', '.env.production.example', '.nvmrc', '.python-version', 'compose.yaml', 'compose.postgres.yaml', 'compose.production.yaml')
function Get-PackageRelativePath($filePath) {
    return [IO.Path]::GetRelativePath($taskRoot, $filePath).Replace([IO.Path]::DirectorySeparatorChar, [char]'/')
}
$taskFiles = Get-ChildItem -LiteralPath $taskRoot -Recurse -File | Where-Object {
    $relative = Get-PackageRelativePath $_.FullName
    $included = $relative -in $rootFiles -or $relative -match '^([.]agents|[.]github|backend|frontend|docs|scripts|Theme-Allsite)/'
    $included = $included -or $relative -in @('ai/models/esi_model_full.joblib', 'ai/models/training_report_full.json')
    $excluded = $relative -match '(^|/)(node_modules|\.next|\.venv|__pycache__|\.pytest_cache|\.ruff_cache|test-results|playwright-report|data|dist|\.git)(/|$)'
    $excluded = $excluded -or $relative -match '(^|/)\.env($|\.(?!(?:production\.)?example$))'
    $excluded = $excluded -or $relative -match '(\.pyc$|\.tsbuildinfo$|\.tmp$|\.bak$|\.dump$|\.db$)'
    $included -and -not $excluded
}
$taskArchive = [IO.Compression.ZipFile]::Open($taskZipPath, [IO.Compression.ZipArchiveMode]::Create)
try {
    foreach ($file in ($taskFiles | Sort-Object FullName)) {
        $relative = Get-PackageRelativePath $file.FullName
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($taskArchive, $file.FullName, $relative, [IO.Compression.CompressionLevel]::Optimal) | Out-Null
    }
} finally { $taskArchive.Dispose() }
$taskCheck = [IO.Compression.ZipFile]::OpenRead($taskZipPath)
try {
    $entries = $taskCheck.Entries.FullName
    if ($entries -contains '.app-db-secret.tmp' -or $entries -match '(^|/)(data|node_modules|.next)/|\.tmp$|(^|/)\.env$') {
        throw 'Unsafe package entry detected; do not distribute this archive'
    }
    foreach ($required in @('README.md', '.env.production.example', 'backend/app/main.py', 'docs/HOSPITAL_READINESS.md', 'ai/models/esi_model_full.joblib')) {
        if ($entries -notcontains $required) { throw "Missing required package entry: $required" }
    }
} finally { $taskCheck.Dispose() }
Write-Output $taskZipPath
Write-Output ('Files: ' + $taskFiles.Count)
Write-Output 'Verified: templates and local model included; runtime secrets/data/dependencies excluded.'
Get-FileHash -LiteralPath $taskZipPath -Algorithm SHA256 | Select-Object Hash
