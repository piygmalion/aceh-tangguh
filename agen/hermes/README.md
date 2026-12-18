# Pengelola SIK Aceh (Hermes Agent)

Distribusi profil [Hermes Agent](https://hermes-agent.nousresearch.com/docs/) (Nous Research) untuk agen yang mengelola pengembangan repositori ini. Folder ini dipasang ke Hermes sebagai profil `pengelola-sik`; isinya identitas, aturan, skill, dan konfigurasi keamanan agen. Kunci API, memori, dan riwayat obrolan tidak pernah ada di sini.

## Apa yang dikerjakan agen

| Skill | Kapan | Hasil |
| --- | --- | --- |
| `pengelola-triase` | "apa berikutnya?", jadwal Senin 08.00 WIB | Daftar yang rusak, yang menunggu pemilik, dan tiga usulan tiket |
| `pengelola-kerjakan-tiket` | pemilik menyuruh mengerjakan tiket | Worktree sendiri, jurnal niat/bukti sesuai `docs/agents/00-protokol.md`, lint + typecheck + tes, PR siap ditinjau |
| `pengelola-tinjau-pr` | pemilik minta PR ditinjau | Vonis siap merge / perlu perubahan / jangan merge |
| `pengelola-laporan` | jadwal harian 07.30 WIB | Laporan singkat; diam (`[SILENT]`) bila tidak ada yang berubah |

Agen bekerja di samping Penjaga (`agen/penjaga`). Penjaga memantau kesegaran data dan meninjau PR di GitHub; Pengelola merencanakan dan mengerjakan pengembangan.

## Batas yang dikunci

Aturan perilaku ada di `SOUL.md`. Yang dikunci mesin ada di `config.yaml`:

- `approvals.deny` menolak perintah ini di semua mode, juga saat pemilik ada: `gh pr merge`, `gh pr review --approve`, `gh api` ke merge / auto-merge / ruleset / deploy key / secret, `gh secret`, `gh workflow run`, `gh repo edit/delete`, `git push` paksa atau ke `main`/`master`, `supabase db push/reset/link/secrets`, `supabase migration repair`, `vercel --prod/promote/rollback/env`, dan `psql` ke Supabase produksi. Catatan: nama cabang yang memuat kata `main` atau `master` ikut tertolak saat di-push; beri nama lain.
- Jalan tanpa orang (jadwal, bangun dari kanban, API) menolak semua perintah berbahaya (`cron_mode`, `single_query_mode`, `unattended_mode` = `deny`). Hermes sendiri juga menolak merge, rilis, tulisan `gh api`, dan push ke `main` dari jalan tanpa orang.
- Token GitHub agen dibatasi di sisi GitHub (lihat langkah 4). Ruleset `main: E2E wajib` tetap berlaku untuk PR agen.

Perubahan basis data produksi selalu diserahkan sebagai berkas SQL untuk pemilik jalankan di SQL Editor Supabase.

## Pemasangan di VPS Ubuntu 24.04

Pilih **OS biasa → Ubuntu 24.04 LTS** saat memesan VPS (bukan templat aplikasi "Hermes Agent"): agen perlu Node 22, git, `gh`, dan repo di mesin yang sama. Ukuran: 2 vCPU, RAM 4 GB atau lebih, disk 40 GB.

### 1. Siapkan mesin (sebagai root, sekali)

```bash
apt-get update && apt-get -y upgrade
apt-get install -y git curl build-essential ufw
ufw allow OpenSSH && ufw --force enable          # tidak ada port lain yang dibuka

# Node 22 (sesuai .nvmrc)
curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y nodejs

# GitHub CLI (repo resmi)
curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg -o /usr/share/keyrings/githubcli-archive-keyring.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" > /etc/apt/sources.list.d/github-cli.list
apt-get update && apt-get install -y gh

# Pengguna khusus agen, tanpa sudo
adduser --disabled-password --gecos "" hermes
loginctl enable-linger hermes                    # layanan agen tetap jalan tanpa login
```

### 2. Pasang Hermes (sebagai pengguna `hermes`)

```bash
su - hermes
curl -fsSL https://hermes-agent.nousresearch.com/install.sh | bash
source ~/.bashrc
hermes --version
```

### 3. Klon repo dan pasang profil

```bash
git clone https://github.com/piygmalion/aceh-tangguh.git ~/aceh-tangguh
cd ~/aceh-tangguh && npm ci
bash agen/hermes/skrip/pasang.sh telegram        # atau tanpa argumen untuk laporan lokal saja
```

Skrip ini memasang profil `pengelola-sik`, menyetel folder kerja obrolan ke repo, dan membuat dua jadwal dalam keadaan **jeda**. Aman dijalankan ulang setelah `git pull` untuk memperbarui agen.

### 4. Token GitHub khusus agen

Buat [fine-grained token](https://github.com/settings/personal-access-tokens/new) dengan:

- Repository access: **Only select repositories → `piygmalion/aceh-tangguh`**.
- Permissions: Contents **Read and write**, Pull requests **Read and write**, Issues **Read and write**, Actions **Read**, Commit statuses **Read**, Metadata **Read**. Jangan beri Administration, Secrets, Environments, atau Workflows.
- Masa berlaku 90 hari (perbarui sebelum habis).

Tulis ke `.env` profil (jangan ke repo):

```bash
nano "$(hermes -p pengelola-sik config env-path)"
# GH_TOKEN=github_pat_...
```

Atur juga identitas commit agen di repo itu:

```bash
cd ~/aceh-tangguh
git config user.name "Pengelola SIK Aceh"
git config user.email "92039011+piygmalion@users.noreply.github.com"
git config credential.helper '!gh auth git-credential'
```

### 5. Pilih model

```bash
hermes -p pengelola-sik model
```

Untuk pekerjaan kode, pilih model kelas teratas dari penyedia yang Anda punya kuncinya (Anthropic, OpenAI, OpenRouter, atau Nous Portal). Kunci tersimpan di `.env` profil.

### 6. Hubungkan Telegram (opsional, disarankan)

1. Buat bot lewat @BotFather, salin tokennya.
2. Cari ID Telegram Anda lewat @userinfobot.
3. Tambahkan ke `.env` profil:
   ```
   TELEGRAM_BOT_TOKEN=...
   TELEGRAM_ALLOWED_USERS=<ID Anda saja>
   ```
4. Pasang gateway sebagai layanan (satu gateway melayani semua profil):
   ```bash
   hermes gateway install
   hermes gateway start
   hermes gateway status
   ```

Tanpa gateway, jadwal tidak berjalan. WhatsApp tidak dipakai untuk agen ini (notifikasi PR ke WhatsApp tetap mati sesuai keputusan 30 Oktober).

### 7. Uji lalu nyalakan jadwal

```bash
cd ~/aceh-tangguh
hermes -p pengelola-sik chat -q "Jalankan triase sesuai skill pengelola-triase."
hermes -p pengelola-sik cron list --all
hermes -p pengelola-sik cron resume "Laporan pagi SIK Aceh"
hermes -p pengelola-sik cron resume "Triase mingguan SIK Aceh"
```

## Pemasangan di Windows (untuk mencoba dulu)

```powershell
iex (irm https://hermes-agent.nousresearch.com/install.ps1)
cd C:\Users\<Anda>\...\aceh-tangguh
powershell -ExecutionPolicy Bypass -File agen\hermes\skrip\pasang.ps1
hermes -p pengelola-sik model
```

Jangan menjalankan agen yang sama di Windows dan VPS sekaligus dengan token Telegram yang sama.

## Memperbarui agen

Ubah berkas di folder ini lewat PR, naikkan `version` di `distribution.yaml`, lalu setelah merge di VPS:

```bash
cd ~/aceh-tangguh && git pull && bash agen/hermes/skrip/pasang.sh telegram
hermes -p pengelola-sik sessions refresh-prompts   # obrolan yang sedang berjalan memakai SOUL baru
```

Memori, sesi, `.env`, dan status jeda jadwal tidak tersentuh oleh pembaruan.

## Isi

```
distribution.yaml    manifes distribusi Hermes
SOUL.md              identitas, wewenang, dan larangan agen
config.yaml          approvals dan daftar tolak perintah
skills/sik-aceh/     empat skill (triase, kerjakan tiket, tinjau PR, laporan)
skrip/pasang.sh      pemasang Linux/macOS/WSL2
skrip/pasang.ps1     pemasang Windows
```
