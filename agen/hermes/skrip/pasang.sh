#!/usr/bin/env bash
# Pasang agen Pengelola SIK Aceh ke Hermes (Linux, macOS, WSL2).
# Pemakaian: bash agen/hermes/skrip/pasang.sh [tujuan-laporan]
#   tujuan-laporan: local (bawaan), telegram, discord, atau platform:chat_id
# Aman diulang: profil diperbarui, jadwal yang sudah ada tidak digandakan.
set -euo pipefail

TUJUAN="${1:-local}"
PROFIL="pengelola-sik"
DIR_AGEN="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO="$(git -C "$DIR_AGEN" rev-parse --show-toplevel)"

command -v hermes >/dev/null || { echo "Hermes belum terpasang. Lihat agen/hermes/README.md langkah 1." >&2; exit 1; }
command -v gh >/dev/null || echo "Peringatan: GitHub CLI (gh) belum terpasang; agen butuh gh untuk issue dan PR." >&2

DAFTAR_PROFIL="$(hermes profile list 2>/dev/null || true)"
if grep -qE "(^|[[:space:]◆])${PROFIL}([[:space:]]|$)" <<<"$DAFTAR_PROFIL"; then
  echo "Profil ${PROFIL} sudah ada: memperbarui dari ${DIR_AGEN}"
  hermes profile install "$DIR_AGEN" --force --alias -y
else
  hermes profile install "$DIR_AGEN" --alias -y
fi

# Obrolan lewat gateway (Telegram dll.) bekerja di folder repo ini.
hermes -p "$PROFIL" config set terminal.cwd "$REPO" >/dev/null

buat_jadwal() {
  local nama="$1" jadwal="$2" skill="$3" prompt="$4"
  local daftar
  daftar="$(hermes -p "$PROFIL" cron list --all 2>/dev/null || true)"
  if grep -qF "$nama" <<<"$daftar"; then
    echo "Jadwal '${nama}' sudah ada, dilewati."
    return
  fi
  hermes -p "$PROFIL" cron create "$jadwal" "$prompt" \
    --name "$nama" --skill "$skill" --workdir "$REPO" \
    --timezone Asia/Jakarta --deliver "$TUJUAN" --catch-up off \
    --paused --paused-reason "Nyalakan setelah model dan gh siap: ${PROFIL} cron resume '${nama}'"
}

buat_jadwal "Laporan pagi SIK Aceh" "30 7 * * *" pengelola-laporan \
  "Susun laporan pengembangan SIK Aceh untuk pemilik sesuai skill pengelola-laporan. Hanya-baca: jangan membuat cabang, commit, atau PR dalam jalan ini."
buat_jadwal "Triase mingguan SIK Aceh" "0 8 * * 1" pengelola-triase \
  "Susun triase backlog SIK Aceh sesuai skill pengelola-triase dan usulkan tiga tiket berikutnya. Hanya-baca: jangan memulai tiket dalam jalan ini."

cat <<PESAN

Selesai. Langkah berikutnya (lihat agen/hermes/README.md):
  1. ${PROFIL} model                      pilih penyedia dan model
  2. isi GH_TOKEN di \$(${PROFIL} config env-path) atau jalankan gh auth login
  3. cd "${REPO}" && ${PROFIL}            mulai bicara dengan agen
  4. ${PROFIL} cron list --all            jadwal dibuat dalam keadaan jeda
PESAN
