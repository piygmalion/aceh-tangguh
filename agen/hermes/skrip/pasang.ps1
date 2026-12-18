# Pasang agen Pengelola SIK Aceh ke Hermes (Windows native, PowerShell).
# Pemakaian, dari folder repo:
#   powershell -ExecutionPolicy Bypass -File agen\hermes\skrip\pasang.ps1 [-Tujuan local]
#   -Tujuan: local (bawaan), telegram, discord, atau platform:chat_id
# Aman diulang: profil diperbarui, jadwal yang sudah ada tidak digandakan.
param([string]$Tujuan = "local")
$ErrorActionPreference = "Stop"

$Profil = "pengelola-sik"
$DirAgen = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$Repo = (& git -C $DirAgen rev-parse --show-toplevel).Trim()
if ($LASTEXITCODE -ne 0) { throw "Folder agen tidak berada di dalam repo git." }
$Repo = [System.IO.Path]::GetFullPath($Repo)

if (-not (Get-Command hermes -ErrorAction SilentlyContinue)) {
  throw "Hermes belum terpasang. Lihat agen\hermes\README.md langkah 1."
}
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
  Write-Warning "GitHub CLI (gh) belum terpasang; agen butuh gh untuk issue dan PR. Pasang: winget install --id GitHub.cli"
}

$daftarProfil = (& hermes profile list 2>$null | Out-String)
if ($daftarProfil -match "(^|[^\w-])$([regex]::Escape($Profil))(\s|$)") {
  Write-Host "Profil $Profil sudah ada: memperbarui dari $DirAgen"
  & hermes profile install $DirAgen --force --alias -y
} else {
  & hermes profile install $DirAgen --alias -y
}
if ($LASTEXITCODE -ne 0) { throw "hermes profile install gagal (kode $LASTEXITCODE)." }

# Obrolan lewat gateway (Telegram dll.) bekerja di folder repo ini.
& hermes -p $Profil config set terminal.cwd $Repo | Out-Null

function Buat-Jadwal([string]$Nama, [string]$Jadwal, [string]$Skill, [string]$Prompt) {
  $daftar = (& hermes -p $Profil cron list --all 2>$null | Out-String)
  if ($daftar.Contains($Nama)) {
    Write-Host "Jadwal '$Nama' sudah ada, dilewati."
    return
  }
  & hermes -p $Profil cron create $Jadwal $Prompt `
    --name $Nama --skill $Skill --workdir $Repo `
    --timezone Asia/Jakarta --deliver $Tujuan --catch-up off `
    --paused --paused-reason "Nyalakan setelah model dan gh siap: hermes -p $Profil cron resume '$Nama'"
  if ($LASTEXITCODE -ne 0) { throw "Gagal membuat jadwal '$Nama' (kode $LASTEXITCODE)." }
}

Buat-Jadwal "Laporan pagi SIK Aceh" "30 7 * * *" "pengelola-laporan" `
  "Susun laporan pengembangan SIK Aceh untuk pemilik sesuai skill pengelola-laporan. Hanya-baca: jangan membuat cabang, commit, atau PR dalam jalan ini."
Buat-Jadwal "Triase mingguan SIK Aceh" "0 8 * * 1" "pengelola-triase" `
  "Susun triase backlog SIK Aceh sesuai skill pengelola-triase dan usulkan tiga tiket berikutnya. Hanya-baca: jangan memulai tiket dalam jalan ini."

Write-Host ""
Write-Host "Selesai. Langkah berikutnya (lihat agen\hermes\README.md):"
Write-Host "  1. hermes -p $Profil model                 pilih penyedia dan model"
Write-Host "  2. isi GH_TOKEN di berkas dari: hermes -p $Profil config env-path"
Write-Host "  3. cd `"$Repo`"; hermes -p $Profil          mulai bicara dengan agen"
Write-Host "  4. hermes -p $Profil cron list --all       jadwal dibuat dalam keadaan jeda"
