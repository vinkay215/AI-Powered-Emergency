param(
  [string]$Branch = "master"
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$BaseUrl = "https://raw.githubusercontent.com/thanglequoc/vietnamese-provinces-database/$Branch/json"
$TempData = Join-Path ([System.IO.Path]::GetTempPath()) "vietnam-administrative-units.json"
$TempMetadata = Join-Path ([System.IO.Path]::GetTempPath()) "vietnam-administrative-metadata.json"

Invoke-WebRequest -UseBasicParsing "$BaseUrl/vn_only_simplified_json_generated_data_vn_units_minified.json" -OutFile $TempData
Invoke-WebRequest -UseBasicParsing "$BaseUrl/vn_provinces_metadata.json" -OutFile $TempMetadata

$Data = Get-Content -Raw $TempData | ConvertFrom-Json
$Metadata = Get-Content -Raw $TempMetadata | ConvertFrom-Json
$WardCount = ($Data | ForEach-Object { $_.Wards.Count } | Measure-Object -Sum).Sum

if ($Data.Count -ne 34) { throw "Dataset không có đúng 34 tỉnh/thành (nhận được $($Data.Count))." }
if ($WardCount -lt 1) { throw "Dataset không có phường/xã." }
if (-not $Metadata.DatasetVersion -or -not $Metadata.GeneratedAt) { throw "Metadata dataset không hợp lệ." }

$FrontendData = Join-Path $ProjectRoot "frontend\src\data"
$BackendData = Join-Path $ProjectRoot "backend\app\data"
New-Item -ItemType Directory -Force $FrontendData, $BackendData | Out-Null

Copy-Item $TempData (Join-Path $FrontendData "vietnam-administrative-units.json") -Force
Copy-Item $TempData (Join-Path $BackendData "vietnam-administrative-units.json") -Force
Copy-Item $TempMetadata (Join-Path $FrontendData "vietnam-administrative-metadata.json") -Force
Copy-Item $TempMetadata (Join-Path $BackendData "vietnam-administrative-metadata.json") -Force

$Hash = (Get-FileHash $TempData -Algorithm SHA256).Hash
Write-Host "Đã cập nhật $($Metadata.DatasetVersion): $($Data.Count) tỉnh/thành, $WardCount phường/xã, SHA-256 $Hash" -ForegroundColor Green
