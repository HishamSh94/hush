# Makes the key that signs the app before it goes to Google Play. Run it ONCE. The owner types the password; nobody else sees it.
# The key is saved outside the project, in your own user folder: HushParty-key\hush-party-upload.jks
param([string]$Folder = (Join-Path $env:USERPROFILE 'HushParty-key'))
$ErrorActionPreference = 'Stop'
$file = Join-Path $Folder 'hush-party-upload.jks'
if (Test-Path $file) { Write-Host "You already have a key: $file. Nothing was changed."; exit 1 }
. (Join-Path $PSScriptRoot 'common.ps1')
Write-Host 'Choose a password for the key: 12 characters or more, English letters and digits. Write it down first. You will not see it while typing.'
$first = Read-Password 'Password'
$second = Read-Password 'The same password again'
if ($first -cne $second) { Write-Host 'The two passwords are different. Nothing was made. Run the command again.'; exit 1 }
if ($first -notmatch '^[\x21-\x7E]{12,}$') { Write-Host 'Please use 12 or more English letters, digits or signs, without spaces. Nothing was made. Run the command again.'; exit 1 }
New-Item -ItemType Directory -Force $Folder | Out-Null
$env:HUSH_KEY_PASSWORD = $first
try {
  & (Join-Path (Get-JavaHome) 'bin\keytool.exe') -genkeypair -keystore $file -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 -validity 10000 -dname 'CN=Hush Party' -storepass:env HUSH_KEY_PASSWORD
  if ($LASTEXITCODE -ne 0) { Write-Host 'The key was not made. Send Claude the message above.'; exit 1 }
} finally { Remove-Item Env:HUSH_KEY_PASSWORD }
Write-Host ''
Write-Host "Done. Your key: $file"
Write-Host 'Now copy this file to a second place, such as a USB stick, and keep the password somewhere else. Never send either to anyone.'
