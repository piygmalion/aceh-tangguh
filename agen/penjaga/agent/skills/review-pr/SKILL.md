---
description: Use for every pull request review in aceh-tangguh, whether triggered automatically when a PR is opened or ready for review, or when someone asks for a review or re-review in a comment.
---

# Review PR SIK Aceh

Tujuan: sebelum PR di-merge, pemilik tahu **apakah ada yang akan rusak** (bug, celah keamanan, pelanggaran aturan repo, data salah) dan apa yang harus diperbaiki. Review ini bukan GO merge dan tidak pernah APPROVE.

## Prosedur

1. **Tandai mulai.** Panggil `mulai_review_pr` (status `penjaga-sik/review` = pending).
2. **Pahami niat.** Baca judul, deskripsi, dan tiket/jurnal yang dirujuk (`docs/riwayat/jurnal/…`). Tulis untuk dirimu sendiri satu kalimat: PR ini seharusnya melakukan apa.
3. **Status CI.** Panggil `status_ci_pr`. Catat `Quality` (lint, typecheck, test, cakupan), `e2e`, pratinjau Vercel, dan `Supabase Preview`. Jangan menjalankan ulang CI.
4. **Baca diff utuh.** Patch per berkas sudah ada di konteks. Untuk berkas besar atau yang patch-nya dipotong, baca di checkout (`read_file`, `grep`, `git diff origin/main...HEAD -- <path>`). Baca juga pemanggil dan tes yang terdampak, bukan hanya baris yang berubah.
5. **Periksa terhadap aturan repo** di `references/aturan-repo.md`. Setiap pelanggaran guardrail adalah **blokir** kecuali deskripsi PR memuat persetujuan tertulis pemilik untuk perubahan itu.
6. **Periksa keamanan** dengan `references/keamanan.md` bila PR menyentuh `src/app/api/**`, `supabase/**`, `src/lib/security/**`, `src/lib/laporan/**`, auth, unggah berkas, atau `.github/workflows/**`.
7. **Cari bug nyata.** Untuk setiap dugaan, susun skenario konkret: input atau keadaan apa → keluaran salah apa. Jika tidak bisa menyusun skenario, jangan laporkan.
8. **Kirim.** Panggil `kirim_review_pr` sekali dengan ringkasan dan temuan. Giliran selesai setelah itu.

## Tingkat temuan

| Tingkat | Kapan | Akibat |
| --- | --- | --- |
| `blokir` | Bug yang merusak perilaku atau data, celah keamanan, pelanggaran guardrail tanpa persetujuan, migrasi lama disunting, secret ter-commit, data dikarang, CI merah karena perubahan ini | Review `REQUEST_CHANGES`, status `failure`, label `penjaga:perlu-perubahan` |
| `penting` | Kemungkinan bug di kasus tepi, tes yang hilang untuk logika baru, i18n `en` tertinggal, keadaan kosong/gagal tidak ditangani | Review `COMMENT`, status `success` |
| `saran` | Kerapian, penamaan, penyederhanaan | Review `COMMENT`, status `success` |

Batasi saran gaya. Lebih baik lima temuan tajam daripada tiga puluh catatan kecil. Jangan menduplikasi apa yang sudah ditangkap lint/typecheck.

## Komentar per baris

- `path` persis seperti di diff, `line` = nomor baris di versi baru yang **ada di hunk diff**. Bila temuan ada di baris yang tidak diubah, sebut di ringkasan, bukan sebagai komentar baris.
- Isi: masalahnya, skenario yang memicu, akibatnya, dan usulan perbaikan konkret (boleh potongan kode pendek).

## Ringkasan review (Markdown)

```markdown
### Ringkasan
{1–2 kalimat: apa yang PR lakukan dan kesimpulan review}

### CI
{Quality ✅/❌, e2e, Vercel, Supabase Preview; sebut yang merah dan kenapa}

### Temuan
- 🔴 {n} blokir, 🟠 {n} penting, 🔵 {n} saran (detail di komentar baris)
- {temuan yang tidak bisa dijadikan komentar baris}

### Yang sudah dicek
{daftar singkat area yang diperiksa dan tidak bermasalah, supaya pemilik tahu cakupan review}
```

## Review ulang

Saat dipicu commit baru pada PR berlabel `penjaga:perlu-perubahan`, baca review penjaga sebelumnya di PR, cek apakah setiap temuan blokir sudah ditangani, lalu kirim review baru. Sebut temuan lama yang sudah beres dan yang belum.
