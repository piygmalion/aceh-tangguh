# Dokumentasi SIK Aceh

Halaman ini membantu Anda menemukan dokumen yang tepat. Kalau baru bergabung, baca dulu [README](../README.md) dan [CONTRIBUTING](../CONTRIBUTING.md) di root repo, lalu kembali ke sini sesuai kebutuhan.

## Menjalankan dan men-deploy

| Dokumen | Kapan dibaca |
| --- | --- |
| [vercel.md](vercel.md) | Menyiapkan proyek Vercel, variabel env, dan URL cron |
| [admin-setup.md](admin-setup.md) | Menyiapkan konsol staf `/id/admin` dan akun admin |
| [laporan-production.md](laporan-production.md) | Menyalakan formulir laporan warga di produksi |
| [basemap.md](basemap.md) | Memahami peta dasar PMTiles, citra Sentinel, dan lapisan overlay |
| [../supabase/README.md](../supabase/README.md) | Menambah migrasi database dan menjalankan uji RLS lokal |

## Keamanan

| Dokumen | Kapan dibaca |
| --- | --- |
| [../SECURITY.md](../SECURITY.md) | Melaporkan kerentanan, daftar periksa sebelum produksi |
| [../security/attack-surface.md](../security/attack-surface.md) | Daftar semua halaman dan API publik |
| [security/strix.md](security/strix.md) | Menjalankan uji penetrasi Strix |

Ada dua folder keamanan. `security/` di root berisi daftar yang dibaca uji otomatis, jadi path-nya tidak boleh berubah. `docs/security/` berisi panduan untuk operator.

## Data

| Dokumen | Kapan dibaca |
| --- | --- |
| [../data/sik/README.md](../data/sik/README.md) | Menyiapkan berkas lokal Data Kejadian BPBA (`sik_aceh.db`, tidak di-commit) |
| [../scripts/sik/SCHEMA.md](../scripts/sik/SCHEMA.md) | Memahami pemetaan kolom saat impor |
| [../data/drive-clean/README.md](../data/drive-clean/README.md) | Bekerja dengan salinan sheet |
| [opendata-aceh-quality.md](opendata-aceh-quality.md) | Alasan portal OpenData Aceh tidak dipakai sebagai sumber |
| [playbook-analisis-sistem-kebencanaan.md](playbook-analisis-sistem-kebencanaan.md) | Riset pembanding: apa yang membuat sistem kebencanaan lain unggul dan apa yang layak ditiru |

## Rancangan dan keputusan

| Dokumen | Kapan dibaca |
| --- | --- |
| [pengembangan/SRS.md](pengembangan/SRS.md) | Kebutuhan sistem, yang sudah dibangun maupun yang direncanakan |
| [pengembangan/visual/SPEK-TERKUNCI.md](pengembangan/visual/SPEK-TERKUNCI.md) | Aturan visual yang sudah disepakati (warna, huruf, ukuran) |
| [pengembangan/07-konsep-caching.md](pengembangan/07-konsep-caching.md) | Cara aplikasi menyimpan cache data luar |
| [pengembangan/rekomendasi-bmkg-maritim.md](pengembangan/rekomendasi-bmkg-maritim.md) | Sumber data maritim BMKG dan alasan memilih jalurnya |
| [pengembangan/instruksi-terapkan-daily-brief-pg-cron.md](pengembangan/instruksi-terapkan-daily-brief-pg-cron.md) | Cara memasang job `pg_cron` Daily Brief (sudah diterapkan di produksi) |

## Riwayat pengembangan

Sebagian besar fitur dibangun lewat tiket bernomor seperti `FE-34` atau `AN-5`, dikerjakan oleh agen AI dengan pemilik repo sebagai peninjau. Semua catatannya dikumpulkan di [riwayat/](riwayat/) agar keputusan lama tetap bisa ditelusuri. Anda tidak perlu membacanya untuk mulai bekerja. Kalau komentar kode menyebut nomor tiket, catatannya ada di `riwayat/jurnal/<nomor>.md`.

| Dokumen | Isi |
| --- | --- |
| [riwayat/STATUS.md](riwayat/STATUS.md) | Daftar tiket per gelombang dan statusnya |
| [riwayat/jurnal/](riwayat/jurnal/) | Catatan per tiket: niat, langkah, dan bukti |
| [riwayat/bukti/](riwayat/bukti/) | Tangkapan layar bukti untuk beberapa tiket |
| [riwayat/rencana/](riwayat/rencana/) | Rencana kerja per tanggal |
| [riwayat/rencana-tahapan/](riwayat/rencana-tahapan/) | Rencana tahapan per bidang, November 2026 |
| [riwayat/usulan/](riwayat/usulan/) | Usulan pemantauan cron dan kesegaran data, November 2026 |
| [riwayat/06-skema-kerapian.md](riwayat/06-skema-kerapian.md) | Rencana merapikan data, tampilan, dan backend, September 2026 |
| [riwayat/naskah-uji/](riwayat/naskah-uji/) | Naskah uji untuk beberapa tiket |

## Untuk agen AI

Agen yang bekerja di repo ini membaca [`../AGENTS.md`](../AGENTS.md) dan `.cursor/`. Prosedur tiket dan pembagian wilayah kerjanya ada di [agents/](agents/): [00-protokol.md](agents/00-protokol.md) serta brief [01-data](agents/01-data.md), [02-backend](agents/02-backend.md), [03-frontend](agents/03-frontend.md), [04-analis](agents/04-analis.md), dan [05-ecc](agents/05-ecc.md). Folder [agents/skills/](agents/skills/) berisi salinan prosedur kerja, dengan sumber dan lisensi di [ATRIBUSI.md](agents/skills/ATRIBUSI.md).

## Lain-lain

- [manual/](manual/) berisi skrip Python yang menyusun manual Word dari dokumen Markdown, beserta gambarnya.
- `public/docs/` bukan bagian folder ini. Isinya PDF yang disajikan situs, misalnya Kepgub Renduk PRRPKA.
