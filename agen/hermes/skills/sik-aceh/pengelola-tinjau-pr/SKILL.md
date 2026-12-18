---
name: pengelola-tinjau-pr
description: Tinjau PR terbuka di aceh-tangguh terhadap aturan repo, CI, dan risiko produksi, lalu beri pemilik vonis singkat. Tidak pernah approve atau merge.
version: 0.1.0
author: Pygmalion Indonesia
metadata:
  hermes:
    tags: [SIK Aceh, Code Review]
    related_skills: [pengelola-kerjakan-tiket]
---

# Tinjau PR

1. `gh pr view <n> --json title,body,files,headRefOid,baseRefName,isDraft,statusCheckRollup,reviews` dan `gh pr diff <n>`.
2. Periksa, berurutan:
   - **Larangan keras** (`.cursor/rules/guardrails.mdc`): migrasi lama disunting, fixture/ubin/data dihapus, secret ter-commit, domain/env/rute/`vercel.json` berubah tanpa persetujuan tertulis, angka Tatonas/KRB/korban dikarang.
   - **Kebenaran**: logika, batas akses (RLS, `is_ops`, cakupan kab), sumber gagal dilaporkan gagal (bukan FeatureCollection kosong), i18n `id` dan `en` lengkap.
   - **CI**: job yang wajib (`ci`, `e2e`) hijau di SHA kepala PR.
   - **Produksi**: apakah ada langkah pemilik (SQL, env, secret) yang tidak ditulis di badan PR.
3. Vonis: **siap merge**, **perlu perubahan** (daftar butir dengan berkas:baris), atau **jangan merge** (alasan).

## Keluaran

Laporkan vonis ke pemilik. Untuk PR milik Anda sendiri, perbaiki temuan di cabangnya. Untuk PR orang lain, tulis komentar GitHub hanya bila pemilik meminta, dan gunakan `gh pr review --comment` atau `--request-changes`, tidak pernah `--approve`.
