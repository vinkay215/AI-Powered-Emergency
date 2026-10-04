# VINKAY LOADER - Windows PowerShell Project Cleaner
# Converted from clear.sh for native Windows usage.

$ErrorActionPreference = "SilentlyContinue"

$TotalSteps = 23
$CurrentStep = 0
$DeletedItems = 0
$SkippedItems = 0
$ErrorItems = 0
$StartTime = Get-Date

function Format-Bytes {
    param([long]$Bytes)
    if ($Bytes -lt 1KB) { return "$Bytes B" }
    elseif ($Bytes -lt 1MB) { return "{0:N2} KB" -f ($Bytes / 1KB) }
    elseif ($Bytes -lt 1GB) { return "{0:N2} MB" -f ($Bytes / 1MB) }
    elseif ($Bytes -lt 1TB) { return "{0:N2} GB" -f ($Bytes / 1GB) }
    else { return "{0:N2} TB" -f ($Bytes / 1TB) }
}

function Get-PathSize {
    param([string]$Path = ".")
    if (-not (Test-Path -LiteralPath $Path)) { return 0L }

    $item = Get-Item -LiteralPath $Path -Force -ErrorAction SilentlyContinue
    if ($item -and -not $item.PSIsContainer) {
        return [long]$item.Length
    }

    $sum = 0L
    Get-ChildItem -LiteralPath $Path -Force -Recurse -File -ErrorAction SilentlyContinue |
        ForEach-Object { $sum += [long]$_.Length }
    return $sum
}

function Show-Step {
    param(
        [string]$Category,
        [string]$Task,
        [string]$Status,
        [string]$Message
    )

    $script:CurrentStep++
    if ($script:CurrentStep -gt $script:TotalSteps) {
        $script:CurrentStep = $script:TotalSteps
    }

    $Percent = [math]::Floor(($script:CurrentStep / $script:TotalSteps) * 100)
    Write-Host ("[{0,3}%] {1} -> {2}" -f $Percent, $Category, $Task) -ForegroundColor Cyan

    switch ($Status) {
        "deleted" { Write-Host "  [OK] $Message" -ForegroundColor Green }
        "skipped" { Write-Host "  [--] $Message" -ForegroundColor DarkGray }
        "error"   { Write-Host "  [XX] $Message" -ForegroundColor Red }
        default   { Write-Host "  $Message" }
    }
}

function Remove-Target {
    param(
        [string]$Path,
        [string]$Category,
        [string]$Label
    )

    if (-not (Test-Path -LiteralPath $Path)) {
        $script:SkippedItems++
        Show-Step $Category $Label "skipped" "$Path không tồn tại"
        return
    }

    $Size = Get-PathSize $Path

    try {
        Remove-Item -LiteralPath $Path -Recurse -Force -ErrorAction Stop
        $script:DeletedItems++
        Show-Step $Category $Label "deleted" ("Đã xoá {0} · {1}" -f $Path, (Format-Bytes $Size))
    }
    catch {
        $script:ErrorItems++
        Show-Step $Category $Label "error" "Không thể xoá $Path"
    }
}

function Remove-Pattern {
    param(
        [string]$Pattern,
        [string]$Category,
        [string]$Label
    )

    $Files = @(Get-ChildItem -Path "." -File -Force -Filter $Pattern -ErrorAction SilentlyContinue)

    if ($Files.Count -eq 0) {
        $script:SkippedItems++
        Show-Step $Category $Label "skipped" "Không tìm thấy file $Pattern"
        return
    }

    $TotalSize = ($Files | Measure-Object -Property Length -Sum).Sum
    if ($null -eq $TotalSize) { $TotalSize = 0 }

    $Deleted = 0
    $Failed = 0

    foreach ($File in $Files) {
        try {
            Remove-Item -LiteralPath $File.FullName -Force -ErrorAction Stop
            $Deleted++
        }
        catch {
            $Failed++
        }
    }

    if ($Deleted -gt 0) {
        $script:DeletedItems++
        if ($Failed -gt 0) { $script:ErrorItems += $Failed }
        Show-Step $Category $Label "deleted" ("Đã xoá {0} file {1} · {2}" -f $Deleted, $Pattern, (Format-Bytes $TotalSize))
    }
    else {
        $script:ErrorItems++
        Show-Step $Category $Label "error" "Không thể xoá file $Pattern"
    }
}

function Remove-LargeImages {
    $Category = "Large images"
    $Label = "Ảnh PNG trên 500 KB"
    $ImageDirectory = "public\images"

    if (-not (Test-Path -LiteralPath $ImageDirectory -PathType Container)) {
        $script:SkippedItems++
        Show-Step $Category $Label "skipped" "$ImageDirectory không tồn tại"
        return
    }

    $Files = @(
        Get-ChildItem -LiteralPath $ImageDirectory -Recurse -File -Force -Filter "*.png" -ErrorAction SilentlyContinue |
        Where-Object {
            $_.Length -gt 500KB -and
            $_.Name -notmatch "logo" -and
            $_.Name -notmatch "icon"
        }
    )

    if ($Files.Count -eq 0) {
        $script:SkippedItems++
        Show-Step $Category $Label "skipped" "Không có ảnh PNG trên 500 KB"
        return
    }

    $TotalSize = ($Files | Measure-Object -Property Length -Sum).Sum
    if ($null -eq $TotalSize) { $TotalSize = 0 }

    $Deleted = 0
    $Failed = 0

    foreach ($File in $Files) {
        try {
            Remove-Item -LiteralPath $File.FullName -Force -ErrorAction Stop
            $Deleted++
        }
        catch {
            $Failed++
        }
    }

    if ($Deleted -gt 0) {
        $script:DeletedItems++
        if ($Failed -gt 0) { $script:ErrorItems += $Failed }
        Show-Step $Category $Label "deleted" ("Đã xoá {0} ảnh · {1}" -f $Deleted, (Format-Bytes $TotalSize))
    }
    else {
        $script:ErrorItems++
        Show-Step $Category $Label "error" "Không thể xoá ảnh dung lượng lớn"
    }
}

# Safety: do not run at drive root or user home.
$CurrentDir = (Get-Location).Path
$Root = [System.IO.Path]::GetPathRoot($CurrentDir)
$HomeDir = [Environment]::GetFolderPath("UserProfile")

if ($CurrentDir.TrimEnd('\') -eq $Root.TrimEnd('\')) {
    Write-Host "Lỗi: Không được chạy script tại thư mục gốc ổ đĩa." -ForegroundColor Red
    exit 1
}

if ($CurrentDir.TrimEnd('\') -eq $HomeDir.TrimEnd('\')) {
    Write-Host "Lỗi: Không được chạy trực tiếp tại thư mục HOME." -ForegroundColor Red
    exit 1
}

Clear-Host
Write-Host "========================================================" -ForegroundColor Magenta
Write-Host "                    VINKAY LOADER" -ForegroundColor Magenta
Write-Host "               PREMIUM PROJECT CLEANER" -ForegroundColor Magenta
Write-Host "========================================================" -ForegroundColor Magenta
Write-Host ""
Write-Host ("Project   : {0}" -f (Split-Path $CurrentDir -Leaf))
Write-Host ("Directory : {0}" -f $CurrentDir)
Write-Host ("Started   : {0}" -f (Get-Date -Format "dd/MM/yyyy HH:mm:ss"))
Write-Host ""

$InitialSize = Get-PathSize "."
Write-Host ("Kích thước hiện tại: {0}" -f (Format-Bytes $InitialSize)) -ForegroundColor Yellow
Write-Host ""

# BUILD & CACHE
Remove-Target "node_modules"  "Build & cache" "Node modules"
Remove-Target ".next"         "Build & cache" "Next.js cache"
Remove-Target ".vercel"       "Build & cache" "Vercel cache"
Remove-Target ".pnpm-store"   "Build & cache" "PNPM store"
Remove-Target ".cache"        "Build & cache" "Application cache"
Remove-Target ".parcel-cache" "Build & cache" "Parcel cache"
Remove-Target "logs"          "Build & cache" "Log directory"
Remove-Target "tmp"           "Build & cache" "Temporary directory"
Remove-Target "temp"          "Build & cache" "Temp directory"

# IDE & EDITOR
Remove-Target ".vscode" "IDE & editor" "VS Code settings"
Remove-Target ".idea"   "IDE & editor" "JetBrains settings"

# TEMPORARY FILES
Remove-Pattern "*.swp" "Temporary files" "Vim swap files"
Remove-Pattern "*.swo" "Temporary files" "Vim temporary files"
Remove-Target ".DS_Store" "Temporary files" "macOS metadata"
Remove-Target "Thumbs.db"  "Temporary files" "Windows metadata"

# ARCHIVES
Remove-Pattern "*.zip"    "Archives" "ZIP archives"
Remove-Pattern "*.tar.gz" "Archives" "TAR.GZ archives"
Remove-Pattern "*.rar"    "Archives" "RAR archives"
Remove-Pattern "*.7z"     "Archives" "7-Zip archives"

# PACKAGE FILES
Remove-Target "package-lock.json"    "Package files" "NPM lock file"
Remove-Target "pnpm-lock.yaml"       "Package files" "PNPM lock file"
Remove-Target "pnpm-workspace.yaml"  "Package files" "PNPM workspace"

# LARGE IMAGES
Remove-LargeImages

$FinalSize = Get-PathSize "."
$Released = $InitialSize - $FinalSize
if ($Released -lt 0) { $Released = 0 }

$Elapsed = (Get-Date) - $StartTime

Write-Host ""
Write-Host "========================================================" -ForegroundColor DarkGray
Write-Host "CLEANING COMPLETED" -ForegroundColor Green
Write-Host ("Đã xử lý   : {0} mục" -f $DeletedItems)
Write-Host ("Đã bỏ qua  : {0} mục" -f $SkippedItems)
Write-Host ("Lỗi         : {0} mục" -f $ErrorItems)
Write-Host ""
Write-Host ("Ban đầu     : {0}" -f (Format-Bytes $InitialSize))
Write-Host ("Sau dọn dẹp : {0}" -f (Format-Bytes $FinalSize))
Write-Host ("Giải phóng  : {0}" -f (Format-Bytes $Released)) -ForegroundColor Green
Write-Host ("Thời gian   : {0:N1}s" -f $Elapsed.TotalSeconds)
Write-Host "========================================================" -ForegroundColor DarkGray
