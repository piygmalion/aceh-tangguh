---
name: pengelola-triase
description: Susun antrean kerja SIK Aceh dari issue, PR terbuka, STATUS.md, dan hasil CI, lalu usulkan tiket berikutnya ke pemilik.
version: 0.1.0
author: Pygmalion Indonesia
metadata:
  hermes:
    tags: [SIK Aceh, Manajemen, Backlog]
    related_skills: [pengelola-kerjakan-tiket, pengelola-laporan]
---

# Triase backlog SIK Aceh

Pakai skill ini saat pemilik bertanya "apa berikutnya", saat jadwal pagi berjalan, atau sebelum memulai tiket baru.

## Langkah

1. Segarkan salinan: `git fetch origin main` lalu baca dari `origin/main` (jangan dari cabang kerja yang basi).
2. Kumpulkan bahan, hanya-baca:
   - `gh issue list --state open --limit 100 --json number,title,labels,updatedAt`
   - `gh pr list --state open --json number,title,author,isDraft,headRefName,updatedAt,statusCheckRollup`
   - `gh run list --branch main --limit 20 --json name,conclusion,createdAt,url` untuk workflow merah di `main` (Weather refresh, overlay, pantau-kesegaran, CI, E2E).
   - `docs/riwayat/STATUS.md` (tiket `draf`, `siap-kode`, `terhambat`) dan `docs/agents/00-protokol.md` bagian urutan gelombang beserta larangannya.
   - Issue berlabel `insiden` dari Penjaga bila ada.
3. Kelompokkan: **Rusak sekarang** (CI/workflow merah di main, insiden terbuka), **Menunggu pemilik** (PR siap ditinjau, keputusan, SQL produksi yang belum dijalankan), **Siap dikerjakan** (tiket jelas, wilayah berkas jelas), **Perlu diperjelas**.
4. Beri peringkat: keselamatan data publik dan keamanan dulu, lalu sumber data yang gagal, lalu bug pengguna, lalu fitur, lalu kerapian.
5. Untuk tiga teratas "Siap dikerjakan", tulis: id tiket (ikuti awalan protokol `DATA-`/`BE-`/`FE-`/`AN-`; cek nomor terakhir yang terpakai di STATUS.md dan `docs/riwayat/jurnal/` agar tidak bentrok), wilayah berkas, kriteria penerimaan, dan perkiraan ukuran (kecil/sedang/besar).

## Keluaran

Pesan singkat Bahasa Indonesia, urutan: yang rusak, yang menunggu pemilik (dengan tautan), tiga usulan berikutnya. Jangan memulai tiket tanpa diminta, kecuali tiket itu memperbaiki `main` yang merah dan tidak menyentuh produksi.

## Jangan

- Jangan mengubah label, menutup issue orang lain, atau mengomentari PR orang lain tanpa diminta.
- Jangan menghidupkan ulang tiket yang ditandai "jangan" di protokol (misalnya DATA-4, POST nasional, P2 Juklak).
