# Pasang Panel VPS SIK Aceh di Windows dan buat shortcut di Desktop.
# Pemakaian (PowerShell, dari folder repo atau setelah mengunduh dua berkas panel):
#   powershell -ExecutionPolicy Bypass -File agen\hermes\panel\pasang-panel.ps1
$ErrorActionPreference = "Stop"
$Tujuan = Join-Path $env:LOCALAPPDATA "PanelSIK"
New-Item -ItemType Directory -Force -Path $Tujuan | Out-Null

$Sumber = Join-Path $PSScriptRoot "PanelVPS.ps1"
if (Test-Path $Sumber) {
  Copy-Item $Sumber (Join-Path $Tujuan "PanelVPS.ps1") -Force
} else {
  $url = "https://raw.githubusercontent.com/piygmalion/aceh-tangguh/main/agen/hermes/panel/PanelVPS.ps1"
  Invoke-WebRequest -UseBasicParsing $url -OutFile (Join-Path $Tujuan "PanelVPS.ps1")
}

$Desktop = [Environment]::GetFolderPath("Desktop")
$Lnk = Join-Path $Desktop "Panel VPS SIK Aceh.lnk"
$Shell = New-Object -ComObject WScript.Shell
$Sc = $Shell.CreateShortcut($Lnk)
$Sc.TargetPath = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"
$Sc.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$(Join-Path $Tujuan 'PanelVPS.ps1')`""
$Sc.WorkingDirectory = $Tujuan
$Sc.IconLocation = Join-Path $env:SystemRoot "System32\imageres.dll,104"
$Sc.Description = "Kelola VPS agen Pengelola SIK Aceh"
$Sc.Save()

Write-Host "Panel terpasang di $Tujuan"
Write-Host "Shortcut dibuat: $Lnk"
