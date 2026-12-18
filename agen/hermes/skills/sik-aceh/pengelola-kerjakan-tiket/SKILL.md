---
name: pengelola-kerjakan-tiket
description: Kerjakan satu tiket SIK Aceh dari niat sampai PR siap ditinjau, di worktree tersendiri, mengikuti protokol tulis-baca ulang.
version: 0.1.0
author: Pygmalion Indonesia
metadata:
  hermes:
    tags: [SIK Aceh, Git, Pull Request]
    related_skills: [pengelola-triase, pengelola-tinjau-pr]
---

# Kerjakan satu tiket

## Persiapan

1. Baca `AGENTS.md`, `.cursor/rules/guardrails.mdc`, `docs/agents/00-protokol.md`, dan brief wilayah (`docs/agents/01-data.md` … `05-ecc.md`) yang sesuai dengan tiket.
2. Buat worktree dari `origin/main`, satu per tiket:
   ```bash
   git fetch origin main
   git worktree add ../aceh-tangguh-wt/<id> -b hermes/<id>-<ringkas> origin/main
   cd ../aceh-tangguh-wt/<id> && npm ci
   ```
   Jangan bekerja di checkout utama pemilik.
3. Tulis niat di `docs/riwayat/jurnal/<id>.md` (tujuan, berkas, langkah, cara membuktikan, risiko). Baca ulang sebagai orang lain. Jangan mulai kode sebelum niat bisa dijalankan tanpa tebakan.

## Kerjakan

- Ubah hanya berkas yang disebut di niat dan di wilayah brief.
- Tes dulu bila memungkinkan (tes route di samping `route.ts`, tes lib di `src/lib/**/*.test.ts`).
- Perubahan skema, migrasi baru, env, rute, domain, atau `vercel.json` butuh persetujuan tertulis pemilik di tiket. Tanpa itu, berhenti dan tanyakan.
- Untuk perubahan basis data produksi: tulis migrasi baru di repo (nama versi sesuai `supabase/README.md`) **dan** berkas SQL terpisah untuk pemilik jalankan di SQL Editor, dengan kueri pemeriksaan. Jangan pernah menjalankannya sendiri.

## Bukti

Jalankan dan catat di jurnal:

```bash
npm run lint
npm run typecheck
npm test
```

Perubahan UI: `npm run build && npm run start`, buka rute terdampak di `/id/...` dan `/en/...`, cek keadaan kosong dan gagal. Jika satu kriteria belum tertutup bukti, kembali kerjakan. Maksimal lima putaran; setelah itu tulis penghambat dan berhenti.

## PR

```bash
git push -u origin hermes/<id>-<ringkas>
gh pr create --base main --title "<id>: <judul Bahasa Indonesia>" --body-file <berkas>
```

Badan PR: ringkasan, berkas yang diubah, bukti (perintah + hasil), risiko, langkah pemilik (jika ada SQL atau env), dan tafsiran yang Anda pilih bila tugas ambigu. PR siap ditinjau, bukan draf. Tambahkan `piygmalion` sebagai reviewer.

Setelah PR dibuka: pantau CI. Jika gagal karena kode Anda, perbaiki di cabang yang sama. Jangan menonaktifkan, melewati, atau mengkarantina tes. Jangan merge. Hapus worktree setelah PR merge: `git worktree remove ../aceh-tangguh-wt/<id>`.
