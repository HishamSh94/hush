# Shared by make-key.ps1 and build-release.ps1.
function Read-Password([string]$Question) {
  $secret = Read-Host $Question -AsSecureString
  return [Net.NetworkCredential]::new('', $secret).Password
}
function Get-JavaHome {
  $found = Get-ChildItem 'C:\Program Files\Microsoft' -Filter 'jdk-21*' -Directory -ErrorAction SilentlyContinue | Sort-Object Name | Select-Object -Last 1
  if (-not $found) { throw 'Java 21 was not found. Send this message to Claude.' }
  return $found.FullName
}
