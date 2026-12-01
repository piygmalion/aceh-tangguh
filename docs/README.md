# Dokumentasi SIK Aceh

Halaman ini membantu Anda menemukan dokumen yang tepat. Kalau baru bergabung, baca dulu [README](../README.md) dan [CONTRIBUTING](../CONTRIBUTING.md) di root repo, lalu kembali ke sini sesuai kebutuhan.

## Menjalankan dan men-deploy

| Dokumen | Kapan dibaca |
| --- | --- |
| [vercel.md](vercel.md) | Menyiapkan proyek Vercel, variabel env, dan URL cron |
| [admin-setup.md](admin-setup.md) | Menyiapkan konsol staf `/id/admin` dan akun admin |
| [laporan-production.md](laporan-production.md) | Menyalakan formulir laporan warga di produksi |
| [basemap.md](basemap.md) | Memahami peta dasar PMTiles, citra Sentinel, dan lapisan overlay |
| [../supabase/README.md](../supabase/README.md) | Menambah migrasi database |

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

## Riwayat pengembangan

Sebagian besar fitur dibangun lewat tiket bernomor seperti `FE-34` atau `AN-5`, dikerjakan oleh agen AI dengan pemilik repo sebagai peninjau. Catatan per tiket disimpan agar keputusan lama bisa ditelusuri. Anda tidak perlu membacanya untuk mulai bekerja. Kalau komentar kode menyebut nomor tiket, catatannya ada di `pengembangan/jurnal/<nomor>.md`.

| Dokumen | Isi |
| --- | --- |
| [pengembangan/STATUS.md](pengembangan/STATUS.md) | Daftar tiket per gelombang dan statusnya |
| [pengembangan/00-protokol.md](pengembangan/00-protokol.md) | Cara tiket dikerjakan dan diperiksa |
| [pengembangan/jurnal/](pengembangan/jurnal/) | Catatan per tiket: niat, langkah, dan bukti |
| [pengembangan/06-skema-kerapian.md](pengembangan/06-skema-kerapian.md) | Rencana merapikan data, tampilan, dan backend (September 2026) |
| [pengembangan/rencana/](pengembangan/rencana/) | Rencana kerja yang lebih baru (per tanggal) |
| [project/](project/) | Rencana tahapan per bidang, November 2026 |
| [testing/](testing/) | Naskah uji untuk beberapa tiket |

## Lain-lain

- [manual/](manual/) berisi skrip Python yang menyusun manual Word dari dokumen Markdown, beserta gambarnya.
- [agents/skills/](agents/skills/) berisi salinan prosedur kerja untuk agen AI. Sumber dan lisensinya ada di [ATRIBUSI.md](agents/skills/ATRIBUSI.md).
- `public/docs/` bukan bagian folder ini. Isinya PDF yang disajikan situs, misalnya Kepgub Renduk PRRPKA.
