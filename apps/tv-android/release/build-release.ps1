# Builds the signed file for Google Play: dist\HushParty-<version>.aab. Asks for the password of the key (make-key.ps1).
param([string]$Folder = (Join-Path $env:USERPROFILE 'HushParty-key'))
$ErrorActionPreference = 'Stop'
$file = Join-Path $Folder 'hush-party-upload.jks'
if (-not (Test-Path $file)) { Write-Host "No key found at $file. Make it first with make-key.ps1."; exit 1 }
. (Join-Path $PSScriptRoot 'common.ps1')
$app = Split-Path $PSScriptRoot
$dist = Join-Path (Split-Path (Split-Path $app)) 'dist'
$env:JAVA_HOME = Get-JavaHome
$env:HUSH_KEY_FILE = $file
$env:HUSH_KEY_PASSWORD = Read-Password 'Password of your key'
Push-Location $app
try {
  # No background helper (daemon): the password is gone from memory when the build ends.
  & .\gradlew.bat bundleRelease --no-daemon --console=plain -q
  if ($LASTEXITCODE -ne 0) { Write-Host 'The file was not made. If the message above says "password was incorrect", run the command again. Otherwise send it to Claude.'; exit 1 }
} finally { Pop-Location; Remove-Item Env:HUSH_KEY_PASSWORD, Env:HUSH_KEY_FILE }
$version = [regex]::Match((Get-Content (Join-Path $app 'app\build.gradle.kts') -Raw), 'versionName = "([^"]+)"').Groups[1].Value
New-Item -ItemType Directory -Force $dist | Out-Null
$out = Join-Path $dist "HushParty-$version.aab"
Copy-Item (Join-Path $app 'app\build\outputs\bundle\release\app-release.aab') $out -Force
Write-Host "Done. The file for Google Play: $out"
