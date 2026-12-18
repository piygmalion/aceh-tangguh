# Panel VPS SIK Aceh: menu sederhana untuk mengelola VPS agen Pengelola dari Windows.
# Semua perintah berjalan lewat SSH bawaan Windows dengan kunci, tanpa kata sandi tersimpan.
# Pengaturan: %APPDATA%\PanelSIK\pengaturan.json (alamat VPS dan lokasi kunci saja).
$ErrorActionPreference = "Stop"
$Host.UI.RawUI.WindowTitle = "Panel VPS SIK Aceh"

$DirPengaturan = Join-Path ([Environment]::GetFolderPath("ApplicationData")) "PanelSIK"
$BerkasPengaturan = Join-Path $DirPengaturan "pengaturan.json"
$Profil = "pengelola-sik"
$UrlSiapkan = "https://raw.githubusercontent.com/piygmalion/aceh-tangguh/main/agen/hermes/skrip/siapkan-vps.sh"
# Perintah jarak jauh selalu diawali ini: PATH Hermes dan folder repo.
# Tanpa tanda kutip ganda: Windows PowerShell 5.1 membuangnya saat meneruskan argumen ke ssh.
$Awal = 'export PATH=$HOME/.local/bin:$PATH; cd ~/aceh-tangguh 2>/dev/null || true;'

function Baca-Pengaturan {
  if (Test-Path $BerkasPengaturan) { return Get-Content $BerkasPengaturan -Raw | ConvertFrom-Json }
  return $null
}

function Simpan-Pengaturan($p) {
  New-Item -ItemType Directory -Force -Path $DirPengaturan | Out-Null
  $p | ConvertTo-Json | Set-Content -Path $BerkasPengaturan -Encoding UTF8
}

function Atur-Awal {
  Write-Host "Pengaturan pertama Panel VPS SIK Aceh" -ForegroundColor Cyan
  $ip = Read-Host "Alamat IP VPS (mis. 189.31.82.203)"
  $kunci = Join-Path $HOME ".ssh\sik_vps_ed25519"
  $p = [pscustomobject]@{ Host = $ip.Trim(); Kunci = $kunci }
  Simpan-Pengaturan $p
  return $p
}

function Cek-Ssh {
  if (-not (Get-Command ssh -ErrorAction SilentlyContinue)) {
    Write-Host "OpenSSH Client belum ada. Buka Settings > System > Optional features > Add 'OpenSSH Client'." -ForegroundColor Red
    Read-Host "Tekan Enter untuk keluar" | Out-Null
    exit 1
  }
}

function Ssh-Hermes([string]$perintah, [switch]$Interaktif) {
  $arg = @("-i", $P.Kunci, "-o", "IdentitiesOnly=yes", "-o", "ServerAliveInterval=30")
  if ($Interaktif) { $arg += "-t" }
  & ssh @arg "hermes@$($P.Host)" "$Awal $perintah"
}

function Ssh-Root([string]$perintah, [switch]$Interaktif) {
  $arg = @("-i", $P.Kunci, "-o", "IdentitiesOnly=yes")
  if ($Interaktif) { $arg += "-t" }
  & ssh @arg "root@$($P.Host)" $perintah
}

function Jeda { Write-Host ""; Read-Host "Tekan Enter untuk kembali ke menu" | Out-Null }

function Pasang-Kunci {
  $dir = Split-Path $P.Kunci
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  if (-not (Test-Path $P.Kunci)) {
    Write-Host "Membuat kunci SSH baru di $($P.Kunci)"
    # Lewat cmd agar kata sandi kunci kosong ("") diteruskan benar di PowerShell 5.1 maupun 7.
    & cmd /c "ssh-keygen -t ed25519 -f `"$($P.Kunci)`" -C panel-sik-$env:COMPUTERNAME -N `"`""
  }
  $pub = (Get-Content "$($P.Kunci).pub" -Raw).Trim()
  Write-Host ""
  Write-Host "Kunci publik akan dikirim ke root@$($P.Host). Masukkan kata sandi root VPS sekali (dari panel Hostinger)." -ForegroundColor Yellow
  & ssh "root@$($P.Host)" "umask 077; mkdir -p ~/.ssh; touch ~/.ssh/authorized_keys; grep -qxF '$pub' ~/.ssh/authorized_keys || echo '$pub' >> ~/.ssh/authorized_keys; echo Kunci terpasang."
}

function Status {
  $baris = @(
    "echo '== Server =='", "uptime", "free -h | sed -n 1,2p", "df -h / | tail -1",
    "echo", "echo '== Hermes =='", "hermes --version | head -1",
    "echo", "echo '== Gateway (Telegram dan jadwal) =='", "hermes gateway status 2>&1 | head -15",
    "echo", "echo '== Jadwal =='", "hermes -p $Profil cron list --all 2>&1 | grep -E 'Name:|Next run:|\[(paused|scheduled)\]'",
    "echo", "echo '== Repo =='", "git log --oneline -1", "git status -sb | head -1"
  )
  Ssh-Hermes ($baris -join "; ")
}

function Menu-Jadwal {
  Ssh-Hermes "hermes -p $Profil cron list --all"
  Write-Host ""
  Write-Host "1  Nyalakan 'Laporan pagi SIK Aceh'     2  Jeda 'Laporan pagi SIK Aceh'"
  Write-Host "3  Nyalakan 'Triase mingguan SIK Aceh'  4  Jeda 'Triase mingguan SIK Aceh'"
  switch (Read-Host "Pilih (Enter untuk batal)") {
    "1" { Ssh-Hermes "hermes -p $Profil cron resume 'Laporan pagi SIK Aceh'" }
    "2" { Ssh-Hermes "hermes -p $Profil cron pause 'Laporan pagi SIK Aceh'" }
    "3" { Ssh-Hermes "hermes -p $Profil cron resume 'Triase mingguan SIK Aceh'" }
    "4" { Ssh-Hermes "hermes -p $Profil cron pause 'Triase mingguan SIK Aceh'" }
  }
}

Cek-Ssh
$P = Baca-Pengaturan
if (-not $P) { $P = Atur-Awal }

while ($true) {
  Clear-Host
  Write-Host "=== Panel VPS SIK Aceh ===  hermes@$($P.Host)" -ForegroundColor Green
  Write-Host ""
  Write-Host " Sehari-hari"
  Write-Host "  1  Bicara dengan agen Pengelola"
  Write-Host "  2  Status server, agen, dan jadwal"
  Write-Host "  3  Jalankan laporan sekarang"
  Write-Host "  4  Perbarui agen dari GitHub (git pull + pasang ulang)"
  Write-Host "  5  Mulai ulang gateway (Telegram dan jadwal)"
  Write-Host "  6  Lihat log gateway (50 baris terakhir)"
  Write-Host "  7  Atur jadwal (nyalakan/jeda)"
  Write-Host "  8  Buka terminal VPS sebagai hermes"
  Write-Host ""
  Write-Host " Penyiapan dan perawatan"
  Write-Host "  K  Pasang kunci SSH ke VPS (sekali, butuh kata sandi root)"
  Write-Host "  S  Siapkan VPS pertama kali (sebagai root, aman diulang)"
  Write-Host "  G  Pasang gateway sebagai layanan (setelah token Telegram diisi)"
  Write-Host "  U  Perbarui sistem Ubuntu (sebagai root)"
  Write-Host "  A  Ubah alamat VPS"
  Write-Host "  0  Keluar"
  Write-Host ""
  $pilih = (Read-Host "Pilihan").Trim().ToUpper()
  try {
    switch ($pilih) {
      "1" { Ssh-Hermes "hermes -p $Profil" -Interaktif }
      "2" { Status; Jeda }
      "3" { Ssh-Hermes "hermes -p $Profil cron run 'Laporan pagi SIK Aceh'"; Jeda }
      "4" { Ssh-Hermes "git pull --ff-only && npm ci --no-audit --no-fund --loglevel=error && bash agen/hermes/skrip/pasang.sh && hermes -p $Profil sessions refresh-prompts"; Jeda }
      "5" { Ssh-Hermes "hermes gateway restart && hermes gateway status | head -10"; Jeda }
      "6" { Ssh-Hermes "hermes logs gateway -n 50"; Jeda }
      "7" { Menu-Jadwal; Jeda }
      "8" { Ssh-Hermes "exec bash -l" -Interaktif }
      "K" { Pasang-Kunci; Jeda }
      "S" { Ssh-Root "curl -fsSL $UrlSiapkan | bash" -Interaktif; Jeda }
      "G" { Ssh-Hermes "hermes gateway install && hermes gateway start && hermes gateway status | head -10" -Interaktif; Jeda }
      "U" { Ssh-Root "export DEBIAN_FRONTEND=noninteractive; apt-get update && apt-get -y upgrade && if [ -f /var/run/reboot-required ]; then echo 'Server perlu restart. Jalankan: reboot'; fi" -Interaktif; Jeda }
      "A" { $P = Atur-Awal }
      "0" { exit 0 }
      default { }
    }
  } catch {
    Write-Host "Gagal: $($_.Exception.Message)" -ForegroundColor Red
    Jeda
  }
}
