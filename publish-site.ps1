param(
  [string]$RepoPath = "D:\chatgpt\shadowloop-pan-publish",
  [switch]$NoPush
)

$ErrorActionPreference = "Stop"
$source = $PSScriptRoot
& (Join-Path $source "build-site.ps1")

if (Test-Path $RepoPath) {
  if (-not (Test-Path (Join-Path $RepoPath ".git"))) {
    throw "发布目录已存在但不是 Git 仓库：$RepoPath"
  }
  git -C $RepoPath pull --ff-only origin main
} else {
  git clone https://github.com/shengyangde/shadowloop-pan.git $RepoPath
}

$files = @(
  "index.html",
  "resources.js",
  "app.js",
  "styles.css",
  "site-config.json",
  "build.mjs",
  "build-site.ps1",
  "publish-site.ps1",
  "README.md"
)

foreach ($file in $files) {
  Copy-Item -LiteralPath (Join-Path $source $file) -Destination (Join-Path $RepoPath $file) -Force
}

git -C $RepoPath add -- $files
$changes = git -C $RepoPath status --porcelain
if ($changes) {
  $message = "更新云盘资源 $(Get-Date -Format 'yyyy-MM-dd HH:mm')"
  git -C $RepoPath commit -m $message
  if (-not $NoPush) {
    git -C $RepoPath push origin main
  }
  Write-Host "已发布：$message"
} else {
  Write-Host "资源没有变化，无需发布。"
}
