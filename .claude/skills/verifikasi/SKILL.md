---
name: verifikasi
description: Jalankan pemeriksaan SIK Aceh (lint, typecheck, tes, dan build bila perlu) lalu laporkan bukti. Pakai sebelum mengklaim selesai, sebelum commit akhir, atau sebelum membuka PR.
---

# Verifikasi

Node 22, dependensi dari `npm ci` (npm, bukan Bun). Jalankan dari akar repo:

```bash
npm run lint
npm run typecheck
npm test
```

Tambahkan `npm run build` bila perubahan menyentuh konfigurasi Next, rute, `next.config.mjs`, impor dinamis, atau sesuatu yang hanya pecah saat build. Tambahkan `npm run test:cakupan` bila menambah berkas di `src/lib/` (CI gagal untuk berkas lib baru tanpa tes atau cakupan di bawah 85%).

Untuk perubahan UI, setelah build: `npm run start`, buka rute yang berubah di `/id/...` dan `/en/...`, cek keadaan kosong dan gagal. `npm run test:e2e` menjalankan Playwright + axe terhadap build lokal.

## Gagal

- Jalankan ulang hanya perintah yang gagal selama memperbaiki, lalu sekali penuh di akhir.
- Peringatan lint tidak boleh naik melewati `--max-warnings` di skrip `lint`.
- Jangan menonaktifkan, melewati, atau melemahkan tes supaya hijau.
- Jangan menyetel `STATIC_EXPORT`, `GITHUB_PAGES`, atau `NEXT_PUBLIC_BASE_PATH` supaya build lulus.

## Laporan

Tulis tiap perintah, hasilnya (lulus/gagal, jumlah tes), dan kutipan kegagalan. Perintah yang tidak dijalankan disebut tidak dijalankan. Hijau semua bukan izin merge atau deploy.
