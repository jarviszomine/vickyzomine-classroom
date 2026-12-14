# Vickyzomine AI Classroom - stop the app and the helper. Your classes and profiles are kept.
Set-Location -Path $PSScriptRoot
docker compose stop
if (Test-Path data\vz-helper.pid) {
  Stop-Process -Id (Get-Content data\vz-helper.pid) -ErrorAction SilentlyContinue
  Remove-Item data\vz-helper.pid
}
Write-Host 'Stopped. Start again with start.ps1'
