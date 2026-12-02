---
description: Use when investigating or writing up a data or service incident for SIK Aceh, including the automatic incident issues opened by the 15-minute freshness check.
---

# Laporan insiden

Tujuan laporan: orang yang membacanya di ponsel tahu dalam satu menit **apa yang rusak, seberapa parah, apa dugaan penyebabnya, dan siapa harus melakukan apa sekarang**.

## Tingkat

| Tingkat | Artinya | Contoh |
| --- | --- | --- |
| 🔴 kritis | Data peringatan publik basi lewat dua kali ambang, tabel kosong, atau endpoint publik mati. Warga bisa melihat data lama sebagai data terkini. | Gempa BMKG tidak segar 2 jam; `/api/peringatan-dini` 500 |
| 🟠 peringatan | Lewat ambang tapi belum dua kali lipat, atau hanya sebagian baris. | 3 dari 23 kabupaten cuaca basi; fixture DIBI 4 hari kerja |

Kunci `baca:*` (penjaga tidak bisa membaca) selalu peringatan dan masalahnya di sisi penjaga.

## Prosedur investigasi

Kerjakan berurutan dan berhenti di langkah yang sudah menjelaskan penyebab:

1. **Konfirmasi.** `periksa_kesegaran`. Kalau temuan sudah pulih, katakan itu dan sebut kemungkinan gangguan sesaat. Jangan mengarang penyebab.
2. **Penyegar jalan atau tidak?** `riwayat_workflow` untuk workflow yang relevan (tabel di skill `pantau-kesegaran`). Catat run terakhir yang sukses dan yang gagal, plus langkah yang gagal.
3. **Hulu hidup atau tidak?** `cek_url` ke URL sumber hulu (daftar di skill `sumber-eksternal`). Perhatikan status, `cf-mitigated`, `content-type`, dan cuplikan. Bedakan: hulu mati (5xx/timeout), diblokir (403 + `cf-mitigated: challenge`), format berubah (200 tapi bentuk JSON/HTML lain), atau hulu sehat (masalah di sisi kita).
4. **Perubahan di sisi kita?** Di checkout repo, `git log --since=<waktu terakhir segar> --oneline -- <berkas terkait>` untuk melihat commit yang menyentuh parser, rute cron, atau migrasi. Baca parser yang relevan.
5. **Penyebab belum jelas?** Muat `debug-sistematis` dan ikuti Fase 1–3. Jangan menyarankan perbaikan tanpa akar masalah.

## Templat laporan (balasan di issue)

```markdown
## Laporan investigasi

**Status:** 🔴 kritis | 🟠 peringatan — {masih terjadi / sudah pulih} per {jam} WIB
**Dampak:** {data apa yang basi/salah, di halaman mana warga atau staf melihatnya, sejak kapan}

### Bukti
- {temuan dari periksa_kesegaran: kunci, umur, ambang}
- {run workflow terakhir sukses/gagal, tautan}
- {hasil cek_url hulu: status, header penting}

### Dugaan penyebab
{satu paragraf. Tandai "terbukti" atau "dugaan" dengan jujur.}

### Tindakan segera
1. {langkah konkret + siapa: pemilik / tim data / backend. Sertakan tautan atau perintah persis.}
2. …

### Pencegahan
- {opsional: tes kontrak, alarm, atau perubahan kode yang disarankan, sebagai usulan PR, bukan dikerjakan penjaga}
```

## Aturan

- Waktu dalam WIB (UTC+7), tulis jam dan tanggal.
- Jangan menyalin secret, header Authorization, atau isi antrean `net.http_request_queue`.
- Jangan menjalankan ulang workflow, POST ke rute cron, atau menulis basis data. Tulis perintah yang perlu dijalankan pemilik, misalnya "Jalankan manual workflow `dibi-refresh.yml` dari tab Actions" dengan tautannya.
- Pola gagal yang sudah dikenal (lihat `sumber-eksternal`) harus disebut namanya, supaya pemilik tidak menyelidiki ulang.
- Bila insiden berulang (issue serupa ditutup dalam 7 hari terakhir), sebutkan nomornya dan sarankan perbaikan permanen.
