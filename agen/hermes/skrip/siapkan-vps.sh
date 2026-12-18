#!/usr/bin/env bash
# Siapkan VPS Ubuntu baru untuk agen Pengelola SIK Aceh. Jalankan SEKALI sebagai root:
#   curl -fsSL https://raw.githubusercontent.com/piygmalion/aceh-tangguh/main/agen/hermes/skrip/siapkan-vps.sh | bash
# Aman diulang. Yang dikerjakan:
#   1. paket dasar, firewall (hanya SSH), Node 22, GitHub CLI
#   2. pengguna `hermes` tanpa sudo, kunci SSH root disalin ke pengguna itu
#   3. Hermes Agent, klon repo, `npm ci`, profil pengelola-sik (jadwal dalam keadaan jeda)
# Yang tetap manual (butuh rahasia Anda): model + kunci API, token GitHub, bot Telegram.
set -euo pipefail

CABANG="${CABANG:-main}"
PENGGUNA="hermes"
REPO_URL="https://github.com/piygmalion/aceh-tangguh.git"
NODE_MAYOR=22

langkah() { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }
[ "$(id -u)" -eq 0 ] || { echo "Jalankan sebagai root." >&2; exit 1; }
. /etc/os-release
[ "${ID:-}" = "ubuntu" ] || echo "Peringatan: skrip ini diuji untuk Ubuntu, sistem ini ${PRETTY_NAME:-tidak dikenal}." >&2

langkah "Paket dasar"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq git curl ca-certificates build-essential xz-utils ufw libatomic1 ripgrep unattended-upgrades >/dev/null
dpkg-reconfigure -f noninteractive unattended-upgrades >/dev/null 2>&1 || true

langkah "Firewall: hanya SSH yang dibuka"
# Firewall hanya dinyalakan setelah aturan SSH pasti masuk, agar Anda tidak terkunci.
if ufw allow OpenSSH >/dev/null 2>&1 || ufw allow 22/tcp >/dev/null 2>&1; then
  ufw --force enable >/dev/null 2>&1 || echo "ufw tidak bisa dinyalakan di mesin ini; lewati." >&2
else
  echo "Aturan SSH untuk ufw gagal dibuat; firewall TIDAK dinyalakan." >&2
fi

langkah "Node.js ${NODE_MAYOR} (biner resmi nodejs.org, diverifikasi SHA-256)"
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" != "$NODE_MAYOR" ]; then
  case "$(uname -m)" in x86_64) ARSIT=x64 ;; aarch64) ARSIT=arm64 ;; *) echo "Arsitektur tidak didukung" >&2; exit 1 ;; esac
  BASIS="https://nodejs.org/dist/latest-v${NODE_MAYOR}.x"
  SEMENTARA="$(mktemp -d)"
  curl -fsSL "$BASIS/SHASUMS256.txt" -o "$SEMENTARA/SHASUMS256.txt"
  BERKAS="$(grep -oE "node-v[0-9.]+-linux-${ARSIT}\.tar\.xz" "$SEMENTARA/SHASUMS256.txt" | head -1)"
  curl -fsSL "$BASIS/$BERKAS" -o "$SEMENTARA/$BERKAS"
  (cd "$SEMENTARA" && grep " $BERKAS\$" SHASUMS256.txt | sha256sum -c - >/dev/null)
  rm -rf /usr/local/lib/nodejs && mkdir -p /usr/local/lib/nodejs
  tar -xJf "$SEMENTARA/$BERKAS" -C /usr/local/lib/nodejs --strip-components=1
  for b in node npm npx corepack; do ln -sf "/usr/local/lib/nodejs/bin/$b" "/usr/local/bin/$b"; done
  rm -rf "$SEMENTARA"
fi
node --version

langkah "GitHub CLI"
if ! command -v gh >/dev/null; then
  curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg -o /usr/share/keyrings/githubcli-archive-keyring.gpg
  chmod go+r /usr/share/keyrings/githubcli-archive-keyring.gpg
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" \
    > /etc/apt/sources.list.d/github-cli.list
  apt-get update -qq && apt-get install -y -qq gh >/dev/null
fi
gh --version | head -1

langkah "Pengguna ${PENGGUNA} (tanpa sudo)"
id "$PENGGUNA" >/dev/null 2>&1 || adduser --disabled-password --gecos "" "$PENGGUNA" >/dev/null
RUMAH="$(getent passwd "$PENGGUNA" | cut -d: -f6)"
install -d -m 700 -o "$PENGGUNA" -g "$PENGGUNA" "$RUMAH/.ssh"
if [ -s /root/.ssh/authorized_keys ]; then
  touch "$RUMAH/.ssh/authorized_keys"
  while IFS= read -r kunci; do
    [ -n "$kunci" ] && ! grep -qxF "$kunci" "$RUMAH/.ssh/authorized_keys" && printf '%s\n' "$kunci" >> "$RUMAH/.ssh/authorized_keys"
  done < /root/.ssh/authorized_keys
  chown "$PENGGUNA:$PENGGUNA" "$RUMAH/.ssh/authorized_keys"; chmod 600 "$RUMAH/.ssh/authorized_keys"
else
  echo "Peringatan: root belum punya kunci SSH; tambahkan kunci Anda lalu jalankan ulang skrip ini." >&2
fi
loginctl enable-linger "$PENGGUNA" 2>/dev/null || true

langkah "Hermes Agent, repo, dan profil pengelola-sik (sebagai ${PENGGUNA})"
su - "$PENGGUNA" -s /bin/bash -c "CABANG='$CABANG' REPO_URL='$REPO_URL' bash -s" <<'SEBAGAI_HERMES'
set -euo pipefail
export PATH="$HOME/.local/bin:$HOME/.hermes/bin:$PATH"
if ! command -v hermes >/dev/null; then
  curl -fsSL https://hermes-agent.nousresearch.com/install.sh | bash -s -- --non-interactive --skip-browser --no-gateway-service
  export PATH="$HOME/.local/bin:$HOME/.hermes/bin:$PATH"
fi
hermes --version | head -1
if [ ! -d "$HOME/aceh-tangguh/.git" ]; then
  git clone -q "$REPO_URL" "$HOME/aceh-tangguh"
fi
cd "$HOME/aceh-tangguh"
git fetch -q origin "$CABANG"
git checkout -q -B "$CABANG" "origin/$CABANG"
git config user.name "Pengelola SIK Aceh"
git config user.email "92039011+piygmalion@users.noreply.github.com"
git config credential.helper '!gh auth git-credential'
npm ci --no-audit --no-fund --loglevel=error
bash agen/hermes/skrip/pasang.sh
SEBAGAI_HERMES

cat <<SELESAI

Penyiapan selesai. Dari komputer Anda, masuk sebagai pengguna agen:
  ssh ${PENGGUNA}@$(hostname -I | awk '{print $1}')
lalu lanjutkan agen/hermes/README.md langkah 4 (token GitHub), 5 (model), dan 6 (Telegram).
SELESAI
