# CLAUDE.md — SIK Aceh (repo `aceh-tangguh`)

Instruksi untuk Claude Code di repositori ini. Aturan bersama semua agen ada di `AGENTS.md` dan dimuat di bawah ini, jadi jangan disalin ulang ke sini.

@AGENTS.md

## Urutan bila bentrok

1. Kata Pak Pygmalion pada giliran itu.
2. `AGENTS.md` (dimuat di atas) dan `.cursor/rules/guardrails.mdc`.
3. Berkas ini dan `.claude/rules/*.md`.
4. `docs/agents/00-protokol.md`, lalu skill.

Berkas ini tidak memberi izin baru. Semua larangan di `AGENTS.md` (domain, env, skema, rute, `vercel.json`, secret, data, merge) tetap berlaku.

## Cara kerja

- **Rencanakan dulu untuk tugas multi-langkah.** Baca kode yang terdampak, tulis rencana singkat (atau pakai `docs/agents/skills/writing-plans/SKILL.md` bila `AGENTS.md` mewajibkannya), baru menyunting. Perubahan satu titik tidak perlu rencana.
- **Selalu beri diri cara memeriksa hasil.** Jalankan skill `/verifikasi` sebelum mengklaim selesai. Untuk UI, buka rute `/id/...` dan `/en/...` yang berubah. Klaim tanpa keluaran perintah pada giliran yang sama tidak dihitung.
- **Satu tugas, satu cabang, satu PR.** PR kecil dan fokus. Judul dan deskripsi dalam Bahasa Indonesia. Agen tidak merge.
- **Cari dulu sebelum membuat.** Pakai util, komponen, dan pola yang sudah ada di `src/lib/`, `src/components/`, dan `src/test/` sebelum menulis yang baru.
- **Bug berarti akar masalah.** Untuk peta, cache, Vercel, atau data, ikuti `docs/agents/skills/systematic-debugging/SKILL.md`. Tulis tes yang gagal dulu bila memungkinkan.
- **Jaga konteks.** Pakai subagen untuk pencarian luas atau tinjauan independen, bukan untuk pekerjaan yang beberapa perintah saja. Pecah tugas sehingga tiap bagian selesai dalam setengah jendela konteks. Mulai sesi baru untuk tugas yang tidak berhubungan.
- **Belajar dari kesalahan (compounding).** Bila Claude melakukan kesalahan yang bisa terulang, atau pemilik mengoreksi cara kerja, tambahkan satu baris pelajaran lewat skill `/catat-pelajaran` di PR yang sama. Jangan menunggu disuruh dua kali.

## Jebakan yang sudah diketahui

Fakta berikut sudah memakan waktu di sesi sebelumnya. Periksa ulang bila tampak berubah.

- **Preview dan pratinjau Vercel memakai Supabase produksi** (`whojoxrbcdyotrpolgav`). Tidak ada basis data staging terpisah. Jangan menjalankan alur tulis (lapor, verifikasi, impor) terhadap preview atau produksi untuk menguji.
- **Perubahan basis data produksi diserahkan sebagai berkas SQL** untuk dijalankan pemilik di SQL Editor Supabase, bukan diterapkan langsung. Prompt persetujuan Supabase sering tidak tampak di aplikasi pemilik.
- **Versi migrasi harus sama dengan riwayat produksi.** Baca `supabase/README.md` sebelum menambah atau mengganti nama berkas di `supabase/migrations/`. Deploy otomatis integrasi GitHub Supabase dimatikan.
- **`main` dilindungi** (ruleset "main: E2E wajib"). Push langsung ke `main` hanya untuk workflow data lewat deploy key. Job `e2e` wajib hijau sebelum merge.
- **BMKG maritim dan beberapa sumber resmi memblokir IP server** (tantangan Cloudflare, 403). Laporkan sebagai gagal. Jangan mengembalikan data kosong sebagai sukses.
- **Lapisan bahaya InaRISK di peta masih placeholder grid.** Jangan menyebutnya data resmi di salinan atau laporan.
- **Warna chrome situs sekarang hijau lumut `--accent` `#2b2e1d` dan oranye bakar `--aksi` `#993808`** (PR #219). `--merah-peudeung` masih ada untuk status awas. Sumber kebenaran adalah `src/app/globals.css`, bukan ringkasan visual di `AGENTS.md`.
- **Batas peringatan lint** ada di skrip `lint` (`--max-warnings`). Jumlah peringatan tidak boleh naik.
- **`npx next dev` menulis ulang `AGENTS.md` dan `next-env.d.ts`** (fitur `agentRules` Next 16.5). Kembalikan keduanya dengan `git checkout` sebelum commit.
- **Aksesibilitas:** tautan lompat ke `#konten`, dialog lewat Radix, carousel punya tombol jeda. Pelanggaran axe `serious`/`critical` menggagalkan e2e.

## Aturan per area

Berkas di `.claude/rules/` dimuat otomatis hanya saat Claude menyentuh path yang cocok:

| Berkas | Path |
| --- | --- |
| `.claude/rules/supabase.md` | `supabase/**`, `src/app/api/**`, `src/lib/supabase*/**` |
| `.claude/rules/frontend.md` | `src/app/**/*.tsx`, `src/components/**`, `messages/**`, CSS |
| `.claude/rules/data-sumber.md` | `scripts/**`, `data/**`, `public/fixtures/**`, loader sumber eksternal |
| `.claude/rules/agen.md` | `agen/**`, `docs/agents/**`, `.claude/**`, `.cursor/**`, `AGENTS.md`, `CLAUDE.md` |

## Skill proyek

| Skill | Kapan |
| --- | --- |
| `/verifikasi` | Sebelum klaim selesai, commit akhir, atau membuka PR. |
| `/catat-pelajaran` | Setelah koreksi pemilik atau kesalahan yang bisa terulang. |
| `/frontend-design-audit` | Audit kegunaan UI (15 prinsip, skala 0–4). Bawaan evaluasi saja; lihat aturan lokal di akhir `SKILL.md`. |

Skill wilayah lama tetap di `.cursor/skills/` (misalnya `aceh-*`, `diagnosis-pr-ci-vercel`, `security-review`). Baca langsung bila relevan.

## Preferensi pribadi

Catatan pribadi yang tidak dibagi ke tim taruh di `CLAUDE.local.md` (di-gitignore). Pengaturan izin pribadi di `.claude/settings.local.json`.
