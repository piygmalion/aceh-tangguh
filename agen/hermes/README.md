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

## Pemasangan di VPS Ubuntu

Pilih **OS biasa → Ubuntu LTS** (24.04 atau 26.04) saat memesan VPS, bukan templat aplikasi "Hermes Agent": agen perlu Node 22, git, `gh`, dan repo di mesin yang sama. Ukuran minimum: 2 vCPU, RAM 4 GB, disk 40 GB.

### 1. Pasang Panel VPS SIK Aceh di Windows

Panel adalah menu kecil di PowerShell untuk semua pekerjaan rutin di VPS (bicara dengan agen, status, perbarui, jadwal, log, perawatan). Ia memakai SSH bawaan Windows dengan kunci; kata sandi tidak disimpan.

```powershell
powershell -ExecutionPolicy Bypass -File agen\hermes\panel\pasang-panel.ps1
```

Tanpa salinan repo, unduh dulu: `irm https://raw.githubusercontent.com/piygmalion/aceh-tangguh/main/agen/hermes/panel/pasang-panel.ps1 -OutFile $env:TEMP\pasang-panel.ps1; powershell -ExecutionPolicy Bypass -File $env:TEMP\pasang-panel.ps1`.

Hasilnya shortcut **Panel VPS SIK Aceh** di Desktop. Saat pertama dibuka, panel menanyakan alamat IP VPS.

### 2. Kunci SSH dan penyiapan VPS (sekali)

Di panel:

1. **K**: membuat kunci SSH di `%USERPROFILE%\.ssh\sik_vps_ed25519` dan memasangnya ke root. Masukkan kata sandi root VPS sekali (dari panel penyedia).
2. **S**: menjalankan `skrip/siapkan-vps.sh` sebagai root. Skrip memasang paket dasar, firewall (hanya SSH), Node 22 (biner resmi, dicek SHA-256), GitHub CLI, pengguna `hermes` tanpa sudo (kunci SSH Anda disalin ke situ), Hermes Agent, klon repo, `npm ci`, dan profil `pengelola-sik` dengan jadwal dalam keadaan **jeda**. Aman diulang.

Cara manual tanpa panel, sebagai root di VPS: `curl -fsSL https://raw.githubusercontent.com/piygmalion/aceh-tangguh/main/agen/hermes/skrip/siapkan-vps.sh | bash`.

### 3. Masuk sebagai pengguna agen

Menu **8** di panel membuka terminal VPS sebagai `hermes`. Langkah 4 sampai 6 dikerjakan di terminal itu.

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

Identitas commit agen dan `gh` sebagai pembantu kredensial git sudah disetel oleh `siapkan-vps.sh`.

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
4. Pasang gateway sebagai layanan (satu gateway melayani semua profil): menu **G** di panel, atau
   ```bash
   hermes gateway install && hermes gateway start && hermes gateway status
   ```

Tanpa gateway, jadwal tidak berjalan. WhatsApp tidak dipakai untuk agen ini (notifikasi PR ke WhatsApp tetap mati sesuai keputusan 30 Oktober).

### 7. Uji lalu nyalakan jadwal (atau menu 3 dan 7 di panel)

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

Ubah berkas di folder ini lewat PR, naikkan `version` di `distribution.yaml`, lalu setelah merge pilih menu **4** di panel, atau di VPS:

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
skrip/siapkan-vps.sh penyiapan VPS Ubuntu sekali jalan (sebagai root)
panel/PanelVPS.ps1   menu pengelolaan VPS dari Windows
panel/pasang-panel.ps1  pasang panel + shortcut Desktop
```
