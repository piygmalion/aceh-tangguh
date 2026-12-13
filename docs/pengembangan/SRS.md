# Spesifikasi Kebutuhan Perangkat Lunak (SRS) — SIK Aceh

Sistem Informasi Kebencanaan Aceh

| Butir | Isi |
| --- | --- |
| Versi | 0.5 (draf untuk tinjauan pemilik) |
| Tanggal | 2 Desember 2026 |
| Pemilik | Pygmalion Indonesia |
| Struktur | Mengikuti ISO/IEC/IEEE 29148:2018, bagian SRS |
| Dasar | Kode di cabang `main` per 2 Desember 2026 (commit `4af644b`, PR #203), PR #165–#203, `docs/riwayat/STATUS.md`, brief `docs/agents/00-protokol.md` sampai `05-ecc.md`, `docs/pengembangan/07-konsep-caching.md`, dan rencana tahapan di `docs/riwayat/rencana-tahapan/` |

Dokumen ini adalah SRS **as-built** ditambah kebutuhan **terencana**. Bagian 3.2–3.6 menuliskan kebutuhan yang sudah diwujudkan kode atau tercatat tertahan/draf. Bagian 3.7 memuat kebutuhan dari rencana akselerasi 11 November 2026, yang dokumennya sudah masuk `main` pada 1 Desember 2026. Target kinerja, ketersediaan, dan aksesibilitas ditetapkan 30 November 2026 atas instruksi pemilik (§3.3, §3.5.2, §3.5.3).

---

## 1. Pendahuluan

### 1.1 Tujuan

SRS ini menjadi acuan tunggal kebutuhan SIK Aceh bagi pemilik, pengembang, agen AI yang bekerja di repo, dan peninjau. Setiap tiket baru di `docs/riwayat/jurnal/` dan setiap PR fitur sebaiknya merujuk ID kebutuhan di sini.

### 1.2 Lingkup produk

SIK Aceh adalah portal web kebencanaan untuk Provinsi Aceh (kode provinsi `11`, 23 kabupaten/kota). Fungsinya:

1. Menyajikan informasi publik: peta risiko dan kejadian, peringatan dini, data dan analisis bencana, anggaran, publikasi, Destana, nomor penting, pelatihan, dan mitra.
2. Menerima laporan masyarakat (kejadian dan penanganan) dengan perlindungan data pribadi.
3. Menyediakan konsol staf BPBA dan kabupaten/kota untuk pengelolaan data kejadian dan dampak sesuai **Juklak BNPB No. 7 Tahun 2023** (Standar Data Kejadian dan Dampak Bencana), moderasi laporan, Satu Data Bencana (SDB) daerah, Destana, logistik, rehabilitasi-rekonstruksi, disabilitas, CMS, dan Daily Brief.

Di luar lingkup:

- Pengiriman (POST) data ke sistem nasional BNPB (`data.bnpb.go.id`). Dilarang sampai ada keputusan tertulis.
- Bagian P2 Juklak.
- Pemodelan dampak berbasis PAGER/OpenQuake, dan angka korban yang diturunkan dari skor IRBI atau dari paparan model InaRISK.
- Penebakan kode perangkat Tatonas atau zona KRB.

### 1.3 Definisi dan singkatan

| Istilah | Arti |
| --- | --- |
| BPBA | Badan Penanggulangan Bencana Aceh |
| Juklak | Petunjuk pelaksanaan BNPB No. 7/2023 |
| KIB | Kode Identitas Bencana |
| Fase data | `dinamis` → `diajukan` → `statis` (Juklak) |
| SDB | Satu Data Bencana, katalog dan jadwal kirim daerah |
| Destana | Desa/Kelurahan Tangguh Bencana; PKD = penilaian ketangguhan desa |
| Overlay hidup | Lapisan peta dari hulu (BMKG, MAGMA, Sipongi, Tatonas, maritim) yang disegarkan cron |
| Calon kejadian | Sinyal overlay yang diajukan ke staf untuk diterima atau ditolak menjadi kejadian |
| Tanggapi | Nama tampilan asisten tanya-jawab publik. Kodenya ada di `src/lib/panduan/` dan rutenya `/api/panduan/*` |
| L0–L3 | Lapisan cache: fixture, Postgres, Next Data Cache, browser (`07-konsep-caching.md`) |
| PII | Data pribadi pelapor (nama, NIK, telepon, email, kontak darurat) |
| R3P | Rencana Rehabilitasi dan Rekonstruksi Pascabencana |
| IRBI / KRB | Indeks Risiko Bencana Indonesia / Kawasan Rawan Bencana |
| RLS | Row Level Security Postgres, aturan akses per baris di Supabase |

### 1.4 Rujukan

- `AGENTS.md`, `CONTRIBUTING.md`, `.cursor/rules/guardrails.mdc`
- `docs/agents/00-protokol.md` sampai `05-ecc.md`, `docs/riwayat/STATUS.md`
- `docs/pengembangan/07-konsep-caching.md`, `docs/pengembangan/visual/SPEK-TERKUNCI.md`, `docs/pengembangan/rekomendasi-bmkg-maritim.md`
- `docs/vercel.md`, `docs/admin-setup.md`, `docs/laporan-production.md`, `docs/basemap.md`
- `supabase/README.md`, `supabase/migrations/*.sql`, `supabase/tests/`
- `security/attack-surface.md`
- Juklak BNPB No. 7 Tahun 2023 (`src/lib/sik/juklak.ts`)

### 1.5 Konvensi ID kebutuhan

- `KF-<modul>-<n>`: kebutuhan fungsional.
- `KNF-<kategori>-<n>`: kebutuhan non-fungsional.
- `BTS-<n>`: batasan desain.
- Prioritas: **W** (wajib), **S** (sebaiknya), **O** (opsional).
- Status: **Ada** (terimplementasi di `main`), **Sebagian** (sebagian terimplementasi, sisanya disebut), **Draf** (PR atau tiket draf), **Direncanakan** (belum dikerjakan), **Tertahan** (menunggu pihak luar), **TBD** (menunggu keputusan pemilik).

---

## 2. Deskripsi umum

### 2.1 Perspektif produk

SIK Aceh adalah aplikasi Next.js 16 (App Router) yang berjalan di Vercel region `sin1`. Basis data, autentikasi, dan penyimpanan memakai Supabase (proyek `whojoxrbcdyotrpolgav`). Geometri disimpan sebagai berkas di `public/fixtures` dan `public/tiles` (PMTiles), bukan PostGIS.

Penjadwalan:

| Tugas | Penjadwal primer | Cadangan |
| --- | --- | --- |
| Overlay hidup (`overlay-live-refresh`, `*/15 * * * *`) | `pg_cron` Supabase | GitHub Actions `overlay-live-refresh.yml` |
| Cache cuaca BMKG (`weather-refresh-hourly`, `7 * * * *`) | `pg_cron` | GitHub Actions `weather-refresh.yml` (tiap 6 jam) |
| Daily Brief (`daily-brief-daily`, `0 0 * * *` = 07.00 WIB) | `pg_cron` | GitHub Actions `daily-brief.yml`, ditambah jadwal lanjutan antrean WhatsApp 07.20 dan 07.40 WIB |
| GC media laporan (`laporan-media-gc-daily`, `0 20 * * *` = 03.00 WIB) | `pg_cron` | GitHub Actions `laporan-media-gc.yml` |
| Fixture DIBI dan SiPongi | GitHub Actions (commit bot) | — |
| Re-tiling peta dasar bulanan | GitHub Actions `basemap-monthly-retile.yml` (PR, bukan commit langsung) | — |

Vercel sendiri tidak menjalankan cron.

```
Hulu publik (BMKG, MAGMA, Sipongi, Tatonas, DIBI, InaRISK, Geoportal Aceh, NASA, Open-Meteo)
      │ pg_cron / GitHub Actions / skrip ingest
      ▼
Supabase Postgres (L1) ── Storage (media laporan, cms-media)
      │ SELECT / service role di server
      ▼
Next.js di Vercel: halaman /id /en + /api/* (L2 unstable_cache)
      │
      ▼
Browser: MapLibre + PMTiles, TanStack Query (L3)
```

### 2.2 Kelas pengguna

| Kelas | Peran sistem | Uraian |
| --- | --- | --- |
| Publik | — (anonim) | Membaca portal, mengirim laporan, bertanya ke Tanggapi |
| Super admin | `super_admin` | Semua modul, termasuk CMS, database, dan manajemen staf |
| Operator provinsi | `admin_provinsi` (`admin` lama dinormalkan ke sini) | Operasi provinsi, kunci data statis Juklak, Daily Brief |
| Operator kab/kota | `admin_kabkota` | Operasi terbatas pada kab/kota di profilnya (fail-closed), baik di API maupun di RLS |
| Operator desa | `admin_desa` | Modul Destana untuk desanya |
| Penilai PKD | `penilai_pkd` | Penilaian Destana |
| Admin RR | `admin_rr` | Modul rehabilitasi-rekonstruksi |
| Pimpinan | — (tautan `/brief/[ymd]`) | Membaca Daily Brief |

### 2.3 Lingkungan operasi

- Peramban modern desktop dan seluler. Lebar acuan 390 px dan 1440 px (jurnal FE-72 sampai FE-75).
- Node 22 (dipin di `.nvmrc`, `engines`, dan CI), Next.js 16.5, React 19, next-intl 4, TypeScript 5.
- Vercel (`npm ci`, `npm run build`), Supabase (Postgres 17 di CI uji RLS), GitHub Actions, dan Playwright (Chromium) untuk uji E2E.
- Upstash Redis untuk rate limit terdistribusi, dipasang lewat Vercel Marketplace (`KV_REST_API_URL`/`KV_REST_API_TOKEN`; nama manual `UPSTASH_REDIS_REST_*` juga diterima). Tanpa Upstash, rate limit memakai penghitung Postgres `public.rate_limit_hit`, lalu memori per instance sebagai jalan terakhir.

### 2.4 Batasan desain dan implementasi

| ID | Batasan |
| --- | --- |
| BTS-1 | Bahasa tampilan `id` (bawaan) dan `en`, prefiks locale selalu ada. Path terlokalisasi di `src/i18n/routing.ts`. |
| BTS-2 | Merek tampilan adalah **SIK Aceh**. Nama repo, paket, domain `aceh-tangguh.vercel.app`, nama env, skema, dan rute tidak diganti. |
| BTS-3 | Migrasi yang sudah ada tidak disunting. SQL baru hanya dengan persetujuan tertulis pemilik di PR. Nama berkas migrasi sama dengan versi yang tercatat di `supabase_migrations.schema_migrations` produksi (`supabase/README.md`). Penerapan ke produksi dijalankan pemilik lewat SQL Editor. |
| BTS-4 | Geometri tidak memakai PostGIS. Batas Aceh memakai batas administratif, bukan bbox: pemilahan titik memakai `isInsideAcehWilayah` (bbox dikurangi sudut Sumatera Utara yang diturunkan dari `boundaries-aceh-kab.geojson`). |
| BTS-5 | Visual Peudeung v2 terkunci: Plus Jakarta Sans, `--merah-peudeung #c8102e`, lantai huruf 13 px, warna status peta (aman `#10b981`, waspada `#fbbf24`, siaga `#f97316`, awas `#c8102e`). |
| BTS-6 | Tidak ada deploy GitHub Pages. `STATIC_EXPORT`, `GITHUB_PAGES`, dan `NEXT_PUBLIC_BASE_PATH` tidak disetel di Vercel. |
| BTS-7 | Secret hanya di server (Vercel env, Supabase Vault). Nilai secret tidak pernah masuk git atau dokumen. |
| BTS-8 | Agen hanya membuka PR. Merge, deploy, dan auto-merge memerlukan GO pemilik. |
| BTS-14 | Setiap perubahan kebijakan RLS ikut memperbarui `supabase/tests/snapshot-kebijakan.txt` (`PERBARUI_SNAPSHOT=1 npm run test:db`), agar perubahannya terlihat di diff PR. |

### 2.5 Asumsi dan ketergantungan

- Hulu publik (BMKG, MAGMA, Sipongi, DIBI, InaRISK, NASA GIBS/FIRMS) tersedia tanpa kontrak SLA. Kegagalan hulu harus terlihat sebagai basi atau 503, bukan data kosong.
- Sejak 11 November 2026 `maritim.bmkg.go.id` menantang IP server dengan Cloudflare. Prakiraan maritim dibaca dari halaman publik `www.bmkg.go.id`, dan peringatan gelombang dari `dataweb.bmkg.go.id`. Jalur ini bisa berubah sewaktu-waktu sampai BMKG memberi akses resmi.
- Target RPO basis data (§3.5.2) mengandaikan backup harian Supabase aktif pada paket proyek. Target RPO yang lebih ketat memerlukan Point-in-Time Recovery (keputusan biaya pemilik).
- Pemetaan `loggerKind` Tatonas bergantung pada jawaban tertulis penyedia (AN-3, DATA-4 **Tertahan**).
- Profil staf kab/kota harus diisi operator sebelum akun dipakai (G16).
- Pratinjau Vercel saat ini memakai Supabase produksi. Uji yang menulis data hanya boleh dijalankan terhadap proyek non-produksi (§6).

---

## 3. Kebutuhan spesifik

### 3.1 Antarmuka eksternal

#### 3.1.1 Antarmuka pengguna — halaman publik

| Rute `id` | Rute `en` | Isi |
| --- | --- | --- |
| `/` | `/` | Beranda: hero, pita angka, kartu Peringatan Dini, cuaca, ringkasan DIBI |
| `/peta` | `/peta` | Peta operasional |
| `/lapor`, `/lapor/kejadian`, `/lapor/penanganan` | sama | Formulir laporan masyarakat |
| `/data-bencana` | `/disaster-data` | Tabel dan rekap data kejadian |
| `/analisis-data` | `/disaster-analysis` | Analisis ancaman, IRBI, KRB, paparan InaRISK, histori, proyeksi dampak |
| `/anggaran-bencana` | `/disaster-budget` | Anggaran kebencanaan |
| `/publikasi` | `/publications` | Publikasi dan kegiatan |
| `/sumber-data` | `/data-sources` | Katalog sumber (`src/lib/data-sources.ts`) |
| `/metodologi` | `/methodology` | Metodologi |
| `/destana` | `/destana` | Program Destana |
| `/nomor-penting` | `/emergency-contacts` | Nomor layanan darurat |
| `/pelatihan` | `/training` | Edukasi dan pelatihan |
| `/mitra` | `/partners` | Mitra kebencanaan |
| `/brief/[ymd]` | sama | Daily Brief pimpinan |

Daftar lengkap halaman dan API publik dijaga di `security/attack-surface.md`.

#### 3.1.2 Antarmuka pengguna — konsol staf (`/admin/...`)

`login`, `set-password`, `denied`, `operasi` (dasbor), `moderasi`, `sik/kejadian` (daftar, `baru`, `calon`, `[id]`, `[id]/cetak`), `sik/sdb`, `sik/master`, `sik/logistik`, `sik/destana`, `sik/rehab`, `sik/disabilitas`, `sik/publik`, `cms` (`publikasi`, `kejadian`), `database`, `staf`, `daily-brief`, `anggaran`.

#### 3.1.3 Antarmuka perangkat lunak

| Sistem | Arah | Pemakaian |
| --- | --- | --- |
| Supabase Postgres, Auth, Storage | baca/tulis | Data inti, sesi staf, media |
| BMKG gempa dan cuaca | baca | Overlay hidup, peringatan dini, cuaca |
| BMKG maritim | baca | Prakiraan dari halaman `www.bmkg.go.id/cuaca/maritim/*` (data `__NUXT_DATA__`); peringatan gelombang tinggi dari `dataweb.bmkg.go.id`, dengan halaman PDGT sebagai cadangan |
| MAGMA (PVMBG) | baca | Status gunung api dari `magma.esdm.go.id/_api/home/maps` |
| SiPongi (KLHK) | baca | Titik panas |
| Tatonas | baca | Monitoring perangkat (sebagian tertahan) |
| DIBI BNPB | baca | Rekap kejadian historis |
| InaRISK | baca | Patahan, raster bahaya, fasilitas kesehatan, dan paparan risiko (snapshot berkas) |
| Geoportal Aceh | baca | Wilayah sungai (snapshot berkas) |
| NASA GIBS / FIRMS | baca | Konteks satelit NRT (visual saja) |
| Open-Meteo / WeatherNext | baca | Lapisan cuaca inovasi, terpisah dari BMKG resmi |
| WhatsApp (Fonnte/Wablas) | kirim | Daily Brief. Notifikasi laporan ada di kode tetapi di luar lingkup (KF-LAP-8) |
| Penyedia LLM (OpenAI, Gemini, Grok) | kirim | Jawaban Tanggapi, digerbang `llm-gate` |
| Upstash Redis | baca/tulis | Rate limit terdistribusi |

#### 3.1.4 Antarmuka komunikasi

- HTTPS saja. API JSON di `/api/*`.
- Cron dipanggil dengan bearer secret (`OVERLAY_CRON_SECRET`, `WEATHER_CRON_SECRET`, `DAILY_BRIEF_CRON_SECRET`, `LAPORAN_CRON_SECRET`). Nilai yang sama disimpan di Supabase Vault untuk `pg_cron`. Hanya nama yang dicatat.
- Mutasi staf memeriksa origin (`src/lib/security/origin.ts`).

### 3.2 Kebutuhan fungsional

#### 3.2.1 Beranda dan navigasi (BER)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-BER-1 | Sistem menampilkan beranda dengan hero, pita angka, dan urutan kartu menurut tingkat SIAGA. | W | Ada | FE-62, FE-67, FE-68 |
| KF-BER-2 | Sistem menampilkan kartu Peringatan Dini dengan urutan segar sebelum basi dan baris "+N lainnya". | W | Ada | FE-77, `peringatan-bento-rows.ts` |
| KF-BER-3 | Kartu cuaca menampilkan keadaan "tidak tersedia" bila cache basi atau gagal, bukan data lama sebagai data terkini. Slot "sekarang" dipilih dari jam BMKG yang dibaca sebagai WIB. | W | Ada | FE-76, BE-79, #190 |
| KF-BER-4 | Navigasi, footer, dan semua teks tersedia dalam `id` dan `en`. | W | Ada | `messages/*.json` |
| KF-BER-5 | Bilah darurat dan tombol aksi tetap terbaca dan dapat diketuk di layar seluler. | W | Ada | #184, #185 |

#### 3.2.2 Peta operasional (PETA)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-PETA-1 | Sistem merender peta MapLibre dengan peta dasar PMTiles milik sendiri, tanpa ubin Carto atau OSM publik. Tepi di luar cakupan Aceh dilembutkan. | W | Ada | BM-fallback, `basemap.ts`, #183 |
| KF-PETA-2 | Pengguna dapat menyalakan dan mematikan lapisan dari katalog (fasilitas, infrastruktur, laporan, R3P, IRBI, KRB, hidrologi, overlay hidup). | W | Ada | `map-layers-catalog.ts`, `/api/layers/*` |
| KF-PETA-3 | Status lapisan, fitur terpilih, dan lapisan overlay tersinkron ke URL dengan `history.replaceState`. Mematikan semua lapisan menulis `layers=none`. | W | Ada | FE-2, `map-url-sync.ts`, #192 |
| KF-PETA-4 | Overlay hidup yang gagal tanpa baris menghasilkan 503 dan UI gagal. Keadaan sepi yang sah menghasilkan 200 kosong tanpa `stale`. Lapisan kosong dengan ledger lebih tua dari TTL 2 jam ditandai `stale`. | W | Ada | AN-5, BE-8, FE-3, #190 |
| KF-PETA-5 | Marker diklaster dengan cincin dan hierarki kab/kec/desa. | S | Ada | FE-55 |
| KF-PETA-6 | Klik fitur membuka kartu titik. Desa berkode 10 digit menampilkan profil area dan CTA Tanggapi. Tanggal kartu tampil dalam WIB. | S | Ada | FE-37, `feature-card*.ts`, #190 |
| KF-PETA-7 | Di seluler, peta memakai lembar bawah, laci lapisan, dan popup yang dijepit ke area peta bebas. | W | Ada | FE-72 sampai FE-75 |
| KF-PETA-8 | Lapisan satelit NASA GIBS/FIRMS hanya untuk konteks visual dan tidak memicu calon, PD, atau Daily Brief. | W | Ada | G37 |
| KF-PETA-9 | Re-tiling peta dasar bulanan lewat CI. | O | Ada | #169, hasil pertama #172 (2026-12) |
| KF-PETA-10 | Lapisan fasilitas kesehatan memuat puskesmas dan rumah sakit InaRISK (565 titik di 23 kab/kota) di samping titik penilaian BPBA, dengan sumber tertulis di kartu. | S | Ada di fixture; di produksi setelah SQL upsert DATA-29 dijalankan | DATA-29, #194 |
| KF-PETA-11 | Overlay wilayah sungai Geoportal Aceh (8 wilayah) di grup "Hidrologi". | O | Ada | DATA-31, #194 |

#### 3.2.3 Peringatan dini (PD)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-PD-1 | Sistem menyajikan ringkasan PD dari overlay L1: gempa BMKG, MAGMA, SiPongi, maritim, dan Tatonas. | W | Ada | `/api/peringatan-dini/*`, ECC-C1 |
| KF-PD-2 | MAGMA fail-closed: bila basi, sistem tidak menampilkan data dari cache dan memberi kode alasan (`expired`, dll.). Daftar gunung api dibaca dari API peta MAGMA; daftar kosong dianggap gagal. | W | Ada | BE-74 sampai BE-77, #190, #202 |
| KF-PD-3 | Kartu PD maritim bersumber dari buletin peringatan gelombang BMKG dan tidak menulis ke `overlay_live_features`. Prakiraan perairan Aceh (25 kode) disegarkan paling sering tiap 3 jam dengan TTL 6 jam. | W | Ada | G34, #180, #202 |
| KF-PD-4 | Pemetaan `loggerKind` Tatonas ke jenis perangkat. | W | **Tertahan** | DATA-4, AN-3 |
| KF-PD-5 | Kode cuaca BMKG 17 dan 97 (petir) memunculkan peringatan petir. | S | Ada | #190 |

#### 3.2.4 Laporan masyarakat (LAP)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-LAP-1 | Publik dapat mengirim laporan kejadian berisi identitas (nama 2–120 karakter, NIK 16 digit, telepon/email opsional), lokasi (lat 1,5–6,5; lon 95–98,5; kab wajib; kec/desa opsional), jenis bencana, jawaban kuesioner, addendum ≤500 karakter, dan persetujuan wajib. Pelapor dan laporan disimpan dalam satu transaksi (`simpan_laporan`, hanya `service_role`). | W | Ada | `src/lib/laporan/schemas.ts`, #189 |
| KF-LAP-2 | Publik dapat mengirim laporan penanganan berisi tipe, tanggal (tanggal sungguhan, tidak jauh di masa depan), fase (`tanggap_darurat`, `penanganan`, `rehabilitasi`), status kebutuhan sisa, deskripsi 50–5000 karakter, pelaku, jenis bantuan, estimasi penerima, rating 1–5, dan persetujuan wajib. | W | Ada | idem, #189 |
| KF-LAP-3 | Formulir menyediakan cascade kab → kec → desa dan pengambilan lokasi GPS. | W | Ada | FE-56, `wilayah-cascade.ts`, `gps-lokasi.ts` |
| KF-LAP-4 | Publik dapat mengunggah foto atau video ≤10 MB. Jenis berkas divalidasi lewat magic bytes, dan brand `ftyp` video dibatasi ke MP4/MOV. Metadata (EXIF/GPS) dibuang dari JPEG, PNG, dan WebP; AVIF dan GIF dienkode ulang ke JPEG; HEIC ditolak dengan pesan khusus. Video >4 MB diunggah langsung ke folder karantina `<tipe>/video-masuk/` dan baru dipindah ke `<tipe>/video/` setelah lolos pemeriksaan. Metadata video MP4/MOV (kotak `udta`, `meta`, XMP `uuid`: GPS, merek, model) dibuang tanpa encode ulang pada kedua jalur; video yang struktur kotaknya tak terbaca ditolak. | W | Ada | BE-2, `magic-bytes.ts`, `strip-image-meta.ts`, `strip-video-meta.ts`, #189, #200, #206 |
| KF-LAP-5 | Setiap laporan memperoleh nomor laporan dan status: `draft`, `submitted`, `in_review`, `approved`, `rejected`, `needs_info`, `archived`. Formulir menampilkan nomor itu di layar sukses, serta galat validasi dan galat server dalam satu kalimat. | W | Ada | `status.ts`, #189 |
| KF-LAP-6 | Laporan yang disetujui tampil di peta tanpa PII. Anon hanya membaca kolom publik. | W | Ada | `KEJADIAN_PUBLIC_COLUMNS` |
| KF-LAP-7 | Media laporan yatim dan isi folder karantina dibersihkan GC harian setelah 48 jam. Rujukan dibaca dengan keyset, tanpa batas 1000 baris. | S | Ada | `pg_cron` `laporan-media-gc-daily`, #175, #192, #200 |
| KF-LAP-8 | Cron dan otomasi WhatsApp laporan (`LAPORAN_WA_URL`). Workflow `laporan-wa.yml` dihapus Desember 2026 karena tidak pernah berjalan. Endpoint dan kode antrean `notifikasi_wa` masih ada di repo, tetapi variabel tidak diisi dan fitur ini tidak dikembangkan, dipantau, atau dijadikan backlog. | — | **Di luar lingkup** (keputusan pemilik 11 November 2026, 01.02 WIB) | #155, #157 |
| KF-LAP-9 | Server memvalidasi jawaban kuesioner terhadap definisi formulir (opsi, rentang angka, format tanggal/jam, path berkas `<tipe>/<field>/<nama>`, panjang teks) dan membuang kunci tak dikenal. Field wajib seperti foto sengaja tidak ditolak di server agar laporan darurat tidak hilang. Skor urgensi menghitung tiap field sekali. | W | Ada | #189, #200 |

#### 3.2.5 Moderasi (MOD)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-MOD-1 | Staf dapat meninjau laporan dan mengubah statusnya. | W | Ada | `/admin/moderasi`, `/api/admin/laporan` |
| KF-MOD-2 | `admin_kabkota` hanya melihat dan memverifikasi laporan di kab/kotanya. `reports` warisan menghasilkan 403 untuk kab. Daftar laporan hanya terbuka bagi operator provinsi dan admin kab. | W | Ada | G17, `laporan-scope.ts`, #166, #187 |
| KF-MOD-3 | PII hanya terbaca lewat RLS oleh peran `is_ops()`; admin kab hanya membaca pelapor dari laporan kabnya. | W | Ada | BE-5, #186 |

#### 3.2.6 Kejadian dan dampak Juklak (KEJ)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-KEJ-1 | Staf dapat membuat, membaca, dan mengubah kejadian dengan KIB (sumber `lokasi`, `episentrum`, atau `laut`) dan nomor dari `next_kejadian_nomor`. Admin kab tidak dapat membuat atau memindah kejadian ke kab lain. Bentrok KIB dicoba ulang maksimal 3 kali. | W | Ada | `juklak.ts`, `/api/sik/kejadian`, #166, #188 |
| KF-KEJ-2 | Kejadian memiliki fase data `dinamis` → `diajukan` → `statis`. Hanya operator provinsi yang dapat mengunci dan membuka data statis. Setiap buka kunci tercatat di audit `sdb_validasi`; mengunci ulang statis→statis ditolak 409. | W | Ada | `canLockStatis`, #192 |
| KF-KEJ-3 | Staf mencatat dampak, rincian kerugian (sawah, lahan, kebun, jalan, jembatan, dll.), kaji pengungsian, dan validasi. Kaji pengungsian membawa snapshot dampak sebelumnya. `lahan_ha` tetap kategori Lahan; total lahan untuk DIBI di `lahan_total_ha`. | W | Ada | `/api/sik/kejadian/[id]/*`, #187, #193 |
| KF-KEJ-4 | Sistem menghasilkan peringatan dinamis bila ambang Juklak terlewati. Status `is_bencana` dihitung ulang dari dampak terbaru. | W | Ada | BE-10, #187 |
| KF-KEJ-5 | Daftar kejadian mendukung pencarian dan filter di URL (tahun memakai batas WIB), serta pager jendela. | S | Ada | FE-52, FE-54, #188 |
| KF-KEJ-6 | Detail kejadian dapat dicetak. | S | Ada | `[id]/cetak` |
| KF-KEJ-7 | Sinyal overlay menjadi calon kejadian. Staf menerima atau menolak lewat klaim atomik, dan calon tanpa wilayah disembunyikan dari kab. Calon yang ditolak hanya muncul lagi bila ringkasan sinyalnya (`penyebab_ringkas`: level, magnitudo) berubah. | W | Ada | BE-6, FE-8, G16, #166, #206 |
| KF-KEJ-8 | Operasi DELETE kejadian dan GET dampak dibatasi otorisasi (`authorizeKejadianDelete`, `authorizeDampakRead`). Tulisan yang ditolak RLS (0 baris) dibalas 403. | W | Ada | G1, AN-1, #188 |
| KF-KEJ-9 | Tanggal dan jam kejadian operasional ditampilkan dalam WIB. | W | Ada | #166, #190 |

#### 3.2.7 Satu Data Bencana daerah (SDB)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-SDB-1 | Staf mengelola katalog SDB, jadwal kirim, dan validasi. Status validasi selain "diajukan" hanya dapat ditulis walidata. | W | Ada | DATA-5, BE-9, FE-9, #186 |
| KF-SDB-2 | Sistem menyusun paket SDB per kejadian. Kejadian tanpa laporan dampak ditulis `status_data: "belum_ada_data"` dengan angka `null`, bukan 0. | S | Ada | `/api/sik/kejadian/[id]/sdb-paket`, #199 |
| KF-SDB-3 | Pengiriman ke sistem nasional. | — | **Di luar lingkup** | Larangan POST nasional |

#### 3.2.8 Destana (DES)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-DES-1 | Sistem mendukung dua instrumen: SI dan 17 aktivitas, dengan label transisi. | W | Ada | AN-7, DATA-6, BE-12, FE-13 |
| KF-DES-2 | Penilai PKD menilai desa. Rumus PKD tidak diubah dari sumber; jawaban yang ditolak penilai tidak dihitung. Alur status: submit → kunci → finalisasi; tugas `final` hanya dibuka provinsi atau super admin. Pemilik tugas tidak dapat memfinalkan atau menilai jawabannya sendiri (trigger basis data). | W | Ada | `pkd.ts`, `pkd-access.ts`, #166, #171, #186, #188 |
| KF-DES-3 | Halaman publik Destana tersedia dwibahasa dengan keadaan kosong dan skeleton. Hitungan memakai count basis data. | W | Ada | FE-14, FE-36, #190 |

#### 3.2.9 Modul staf lain (OPS)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-OPS-1 | Dasbor operasi menampilkan alur modul, petunjuk volume, dan keadaan kosong. Dasbor kab hanya menghitung data kabnya. | W | Ada | FE-59, #188 |
| KF-OPS-2 | Modul logistik, master, rehab (R3P), disabilitas, dan publik (pelatihan) tersedia sesuai matriks peran (§3.2.11). | W | Ada | `/admin/sik/*` |
| KF-OPS-3 | CMS staf untuk publikasi dan kejadian, termasuk unggah foto sampul ke `cms-media`. | W | Ada | G36 |
| KF-OPS-4 | Anggaran dan pemulihan hanya untuk staf (RLS staf). | W | Ada | FE-61, `20261001043425_staff_only_anggaran_rls.sql` |

#### 3.2.10 Data dan analisis publik (DAT)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-DAT-1 | Halaman Data bencana menampilkan rekap DIBI Aceh dan kejadian SIK tanpa menjumlahkan sumber yang berbeda. | W | Ada | G20 |
| KF-DAT-2 | Halaman Analisis menampilkan IRBI 2025 dan KRB per kab tanpa menjumlahkan skor ke KPI dan tanpa mengarang zona KRB. Filter `/api/krb?kabupaten=` mencocokkan kode atau nama utuh (awalan Kabupaten/Kab./Kota diabaikan). | W | Ada | G23, #206 |
| KF-DAT-3 | Proyeksi dampak bersifat empiris dari histori kejadian, tanpa model PAGER/OpenQuake. | W | Ada | G24, `proyeksi-dampak.ts` |
| KF-DAT-4 | Katalog sumber data menampilkan setiap sumber dengan label tampilan sesuai aturan merek. | W | Ada | `data-sources.ts`, `sumber-label.ts` |
| KF-DAT-5 | Panel Ancaman × riwayat menampilkan paparan model InaRISK (jiwa terpapar, luas berisiko, potensi kerugian) per kab dan ancaman, dengan catatan bahwa itu potensi model, bukan korban. Data yang tidak ada ditulis "tidak memuat", bukan nol. Satuan kerugian juta rupiah (dikonfirmasi pemilik 1 Desember 2026). | S | Ada | DATA-30, `/api/paparan`, #194 |

#### 3.2.11 Akun, peran, dan otorisasi (AUT)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-AUT-1 | Staf masuk dengan Supabase Auth. Akun baru diundang lewat email dan menetapkan kata sandi. Undangan dapat dikirim ulang tanpa menghapus akun yang belum konfirmasi. | W | Ada | `email-invite.ts`, `/admin/set-password`, #188 |
| KF-AUT-2 | Akses modul mengikuti matriks bawaan di bawah, yang dapat ditimpa per peran oleh tabel `admin_role_modules`. Baris peran persis selalu menang atas alias `admin` lama. RLS tulis memakai matriks yang sama (`sik_can`). | W | Ada | `roles.ts`, `20260927_admin_role_modules.sql`, #176, #192 |
| KF-AUT-3 | `admin_kabkota` tanpa profil kab ditolak (fail-closed). Sumber daya disaring menurut matriks AN-20. Kab dicocokkan lewat katalog (kode bertitik, nama tanpa peduli huruf, awalan Kab./Kota), sama di API dan di SQL `sik_kab_ok`. | W | Ada | G16, #176, #186, #187 |
| KF-AUT-4 | Super admin mengelola staf. Kode kab untuk `admin_kabkota` unik. Penangguhan berlaku setelah validasi dan pembaruan profil berhasil. | W | Ada | G18, `20260923_admin_kabkota_kode_unique.sql`, #188 |
| KF-AUT-5 | RBAC dinamis di luar overlay modul. | — | Di luar lingkup | G33 |

Matriks modul bawaan (`defaultModuleAllowed`; `super_admin` mendapat semua modul):

| Modul | provinsi | kabkota | desa | penilai_pkd | admin_rr |
| --- | :-: | :-: | :-: | :-: | :-: |
| overview | ✓ | ✓ | ✓ | ✓ | ✓ |
| moderasi, kejadian, logistik | ✓ | ✓ | | | |
| master | ✓ | | | | |
| destana | ✓ | ✓ | ✓ | ✓ | |
| rehab | ✓ | ✓ | | | ✓ |
| disabilitas, publikCms | ✓ | ✓ | | | |
| dailyBrief | ✓ | | | | |
| cms, database | | | | | |

#### 3.2.12 Daily Brief (DB)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-DB-1 | Sistem menyusun Daily Brief situasi (compose v2) dari umpan hidup dan menerbitkannya di `/brief/[ymd]`. Gempa dihitung dalam 24 jam bergulir; Tatonas hanya menghitung pos segar WASPADA/AWAS; waktu memakai WIB. | W | Ada | AN-55, BE-39, FE-58, #190 |
| KF-DB-2 | Staf mengelola daftar pelanggan dan arsip brief. Brief dikirim lewat WhatsApp per kelompok 50 dengan klaim sewa per baris, anggaran 45 detik per pemanggilan, dan pemanggilan lanjutan sampai antrean habis. CSV pelanggan di-escape. | W | Ada | `/api/admin/daily-brief/*`, #170, #190, #200 |
| KF-DB-3 | Penjadwalan brief lewat `pg_cron` (`daily-brief-daily`), dengan GitHub Actions sebagai cadangan. | S | Ada | #170, migrasi `20261201045137_daily_brief_pg_cron.sql` |
| KF-DB-4 | Penyusunan brief berbantuan AI. | O | TBD | G32, naskah belum ada |

#### 3.2.13 Tanggapi / asisten (PAN)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-PAN-1 | Publik dapat bertanya. Sistem mencocokkan FAQ/knowledge per kata utuh terlebih dahulu, lalu memakai LLM bila gerbang mengizinkan. | S | Ada | `src/lib/panduan/*`, #191 |
| KF-PAN-2 | Pertanyaan yang tak terjawab dicatat untuk kurasi FAQ, setelah email, nomor telepon (juga yang berpemisah), dan deret angka panjang diredaksi. Regex hanya berjalan atas 1000 karakter pertama. Insert hanya lewat rute server. | S | Ada | `/api/panduan/unknown`, #186, #191, #206 |
| KF-PAN-3 | Tanggapi menyediakan tur halaman dan pintasan ke formulir laporan. | O | Ada | `tour-steps.ts`, `open-tanggapi.ts` |
| KF-PAN-4 | Permintaan pertolongan (ambulans, SOS, "tolong kami", dan padanan Inggris) selalu dijawab sebagai darurat dengan nomor resmi. Kata keadaan korban (terluka, hanyut, tertimbun) dianggap darurat hanya bila kalimatnya bukan pertanyaan data. | W | Ada | #191, #200, `regresi-intent.test.ts` |

#### 3.2.14 Ingest dan penyegaran data (ING)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-ING-1 | Overlay hidup disegarkan cron ke L1 dengan `expires_at` dan ledger `overlay_live_refresh`. GET publik hanya SELECT. `POST /api/cron/overlay-live` membalas 503 bila ada lapisan yang gagal atau semua kode prakiraan maritim gagal. Bila hanya peringatan gelombang BMKG atau sebagian kode maritim yang gagal (sering diblokir Cloudflare dari IP server), respons tetap 200 dengan `degraded: true`, cache lama tetap dipakai, dan workflow cadangan menulis annotation peringatan. Lapisan disegarkan serentak, masing-masing dibatasi 40 detik, agar purge dan revalidasi tetap berjalan dalam `maxDuration` 60 detik. | W | Ada | BE-4, BE-14, BE-16, #170, #206 |
| KF-ING-2 | `pg_cron` job `overlay-live-refresh` (`*/15 * * * *`) menjadi penjadwal primer overlay, dengan GitHub Actions sebagai cadangan. Job tidak memanggil rute bila secret Vault kosong. | W | Ada (diterapkan 29 Oktober 2026) | BE-78 |
| KF-ING-3 | Cache cuaca BMKG disegarkan dengan TTL 4 jam. `pg_cron` job `weather-refresh-hourly` (`7 * * * *`) menjadi penjadwal primer, dengan GitHub Actions tiap 6 jam sebagai cadangan. | W | Ada (diterapkan 29 Oktober 2026) | BE-81, BE-83 |
| KF-ING-4 | Fixture DIBI dan SiPongi disegarkan otomatis lewat commit bot. | W | Ada | `dibi-refresh.yml`, `sipongi-refresh.yml` |
| KF-ING-5 | Ingest memvalidasi checksum dan ambang ETL sebelum menulis. Id titik ganda dibuang sebelum upsert. FIRMS tanpa kolom koordinat dianggap gagal. | W | Ada | DATA-2, #190 |
| KF-ING-6 | Baris overlay kedaluwarsa dipurge oleh fungsi yang tidak dapat dieksekusi anon. | W | Ada | DATA-1, G11 |

### 3.3 Kebutuhan kinerja

| ID | Kebutuhan | Status |
| --- | --- | --- |
| KNF-KIN-1 | Data publik dibaca melalui lapisan cache L1 → L2 (`unstable_cache` + `revalidateTag` setelah tulis) → L3 (TanStack Query). Hulu tidak dipanggil pada jalur GET publik. | Ada |
| KNF-KIN-2 | Peta memakai PMTiles dan LOD (R3P per kab, distribusi desa) agar tidak memuat seluruh geometri desa sekaligus. | Ada |
| KNF-KIN-3 | Core Web Vitals halaman publik (beranda, `/peta`, `/data-bencana`, `/analisis-data`) pada persentil ke-75 perangkat seluler: LCP ≤ 2,5 detik, INP ≤ 200 ms, CLS ≤ 0,1. | Ditetapkan |
| KNF-KIN-4 | Lighthouse seluler (profil bawaan, server produksi lokal `npm run build && npm run start`): skor Performance ≥ 80 untuk beranda dan halaman data, ≥ 70 untuk `/peta`. | Ditetapkan |
| KNF-KIN-5 | Peta `/peta` siap berinteraksi (peta dasar dan lapisan bawaan terlihat) ≤ 4 detik pada profil 4G Lighthouse. Ubin PMTiles ≤ 500 KB per ubin dan arsip < 50 MB (gate B1). | Ditetapkan; anggaran arsip dicek CI (`check-aceh-osm-budget.mjs`) |
| KNF-KIN-6 | Waktu respons API pada p95 dari region `sin1`: GET publik yang dilayani cache L2 ≤ 500 ms; GET staf dan GET publik tanpa cache ≤ 1,5 detik; POST laporan (tanpa unggah berkas) ≤ 2 detik. | Ditetapkan |
| KNF-KIN-7 | Uji beban sebelum rilis besar: 100 pengguna serentak pada beranda dan `/peta` selama 10 menit tanpa respons 5xx di luar 503 overlay yang sah, dengan p95 tetap memenuhi KNF-KIN-6. | Ditetapkan |
| KNF-KIN-8 | Kesegaran data: overlay hidup ≤ 30 menit sejak tulis terakhir (dua siklus `pg_cron`); cache cuaca ≤ 4 jam (TTL); fixture DIBI dan SiPongi ≤ 3 hari kerja WIB. Data yang melewati batas ini wajib ditandai basi (KNF-AND-2). | Ditetapkan; ambang dikodekan di `src/lib/pantau/kesegaran.ts` (#170) |

### 3.4 Kebutuhan basis data logis

- Skema didefinisikan oleh 73 migrasi `supabase/migrations/20260823051100_*` sampai `20261202000000_*`. Nama berkas sama dengan versi di riwayat migrasi produksi (#179). Kelompok utamanya: laporan, profil desa, peta (`map_layers`, `area_feature_meta`, marker), overlay (`overlay_live_features`, ledger, calon), SIK operasional dan Juklak, SDB, Destana, CMS, admin/peran, cuaca, Daily Brief, anggaran, dan rate limit.
- Semua tabel memakai RLS. Tulisan publik melewati service role di server.
- RLS tulis tabel SIK mengikuti modul peran dan batas kab (`sik_can`, `sik_kab_ok`), bukan sekadar `is_staff()` (#176, #186). Tabel turunan kejadian (dampak, lokasi, kebutuhan dan monitoring rehab) hanya terbaca publik bila kejadian induknya terbaca publik (#203).
- Fungsi `SECURITY DEFINER` yang menulis tidak dapat dieksekusi `anon` atau `authenticated`. Objek staging `_tmp_*` peninggalan impor dikunci (#175).
- Retensi: overlay memakai `expires_at` dan purge; media laporan yatim dibersihkan setelah 48 jam. Retensi laporan dan PII **TBD**.

### 3.5 Atribut kualitas

#### 3.5.1 Keamanan dan privasi (KNF-KAM)

| ID | Kebutuhan | Status |
| --- | --- | --- |
| KNF-KAM-1 | PII laporan dienkripsi di aplikasi dan mendukung rotasi kunci (`LAPORAN_PII_KEYS`). `LAPORAN_PII_SALT` kosong dianggap belum diatur dan laporan ditolak. | Ada (BE-7, #189) |
| KNF-KAM-2 | Rate limit per IP per jam untuk POST publik: laporan kejadian 8, laporan penanganan 8, pendaftaran pelatihan 8 (ditambah batas total 100 per hari), unggah 20, Tanggapi tanya 20, Tanggapi tak terjawab 30. Urutan penghitung: Upstash, lalu Postgres `rate_limit_hit`, lalu memori per instance. Bila `RATE_LIMIT_REQUIRE_UPSTASH=1` dan penghitung terdistribusi tidak tersedia, permintaan ditolak (fail-closed). IP klien diambil dari `x-vercel-forwarded-for` dan divalidasi. | Ada (#177, #192) |
| KNF-KAM-3 | Mutasi admin memeriksa origin. Cron memeriksa bearer secret. | Ada |
| KNF-KAM-4 | RPC SECURITY DEFINER yang menulis tidak dapat dieksekusi lewat Data API oleh anon atau authenticated. | Ada (G12, DATA-10, #175) |
| KNF-KAM-5 | Inventaris attack-surface dikunci oleh uji. Setiap rute POST publik baru harus terdaftar. | Ada (`attack-surface-inventory.test.ts`) |
| KNF-KAM-6 | Pemindaian keamanan otomatis lewat Strix. | Ada (`strix.yml`) |
| KNF-KAM-7 | Kepatuhan UU PDP (dasar pemrosesan, masa simpan, hak subjek data). | **TBD** |
| KNF-KAM-8 | Kebijakan RLS dan RPC diuji otomatis di Postgres 17 kosong dengan persona per peran, dan snapshot semua kebijakan dibandingkan di setiap PR. | Ada (`supabase/tests/`, #195) |
| KNF-KAM-9 | Header Content-Security-Policy untuk halaman publik. | Sebagian: Report-Only sejak Desember 2026 (`security/csp.mjs`, laporan ke `/api/csp-report`); diwajibkan setelah log pelanggaran bersih |

#### 3.5.2 Keandalan dan ketersediaan (KNF-AND)

| ID | Kebutuhan | Status |
| --- | --- | --- |
| KNF-AND-1 | Kegagalan hulu tidak pernah dilaporkan sebagai keberhasilan. FeatureCollection kosong akibat sumber gagal adalah kesalahan. Angka pengganti tidak dikarang: `/api/stats/live` membalas `null` saat sumber gagal. | Ada |
| KNF-AND-2 | Data basi diberi tanda `stale`, dan UI membedakan segar, basi, gagal, dan kosong sah. | Ada |
| KNF-AND-3 | Fixture L0 dipakai bila L1 kosong atau hulu belum pernah sukses. | Ada |
| KNF-AND-4 | Pemantauan keterlambatan cron dan kesegaran data, termasuk Tatonas, tanpa mencetak secret dan tanpa menulis baris. | Sebagian: ambang di `src/lib/pantau/kesegaran.ts` dan kontrak jadwal dicek CI (`check-freshness-contract.mjs`); pemantau terjadwal `pantau-kesegaran.yml` tiap 30 menit membaca endpoint publik dan fixture (KF-AKS-12); `cron.job_run_details` belum dibaca |
| KNF-AND-5 | Ketersediaan bulanan ≥ **99,5%** (henti maksimum ±3 jam 39 menit per bulan) untuk halaman publik, `GET /api/peringatan-dini`, dan POST laporan. Konsol staf ≥ 99,5% pada jam kerja WIB. Diukur oleh pemantau eksternal tiap 5 menit ke `/id` dan satu rute API publik. Henti hulu yang ditangani sesuai KNF-AND-1 tidak dihitung sebagai henti. | Ditetapkan |
| KNF-AND-6 | **RTO** (waktu pulih): aplikasi web ≤ 30 menit, lewat rollback ke deployment Vercel sebelumnya; basis data ≤ 4 jam, lewat pemulihan backup Supabase; penjadwal `pg_cron` ≤ 1 jam, dengan GitHub Actions sebagai cadangan selama itu. | Ditetapkan |
| KNF-AND-7 | **RPO** (kehilangan data maksimum): basis data operasional (laporan, kejadian, Destana, SDB, CMS) ≤ 24 jam, dari backup harian. Target berikutnya ≤ 15 menit bila PITR diaktifkan pemilik. Data overlay dan cuaca RPO tidak berlaku karena dapat dibangun ulang dari hulu. Fixture, ubin, dan migrasi RPO nol karena ada di git. | Ditetapkan |
| KNF-AND-8 | Uji pemulihan basis data ke proyek non-produksi minimal sekali per triwulan, dengan hasil dicatat di jurnal. | Ditetapkan |

#### 3.5.3 Kebergunaan dan aksesibilitas (KNF-GUN)

| ID | Kebutuhan | Status |
| --- | --- | --- |
| KNF-GUN-1 | Lantai ukuran huruf 13 px dan kontras sesuai Peudeung v2. | Ada (`type-floor.test.ts`, #178) |
| KNF-GUN-2 | Tata letak responsif dengan acuan 390 px dan 1440 px. | Ada |
| KNF-GUN-3 | Elemen dekoratif memakai `aria-hidden`. Popup, dialog, dan kontrol lapisan dapat dioperasikan dengan papan ketik dan berlabel. | Ada sebagian (FE-16, INS-49, #201) |
| KNF-GUN-4 | Seluruh halaman publik dan konsol staf memenuhi **WCAG 2.1 Level AA**. Kriteria 2.2 AA yang relevan ikut dipenuhi: ukuran target minimum 24×24 px (chip status sudah 44 px), fokus tidak tertutup, dan bantuan konsisten. | Ditetapkan |
| KNF-GUN-5 | Peta interaktif tidak menjadi satu-satunya jalur informasi. Setiap informasi peta punya padanan teks atau tabel: daftar kejadian, kartu PD, dan tabel `sr-only` pada grafik. | Ditetapkan |
| KNF-GUN-6 | Gerak dan animasi menghormati `prefers-reduced-motion`. Kontras teks ≥ 4,5:1, teks besar dan elemen status ≥ 3:1, pada tema terang dan gelap. | Ditetapkan |
| KNF-GUN-7 | Verifikasi aksesibilitas: axe-core di uji Playwright tanpa pelanggaran `serious` atau `critical`; uji papan ketik dan pembaca layar (NVDA di desktop, TalkBack di Android) pada setiap rilis visual besar. | Sebagian: axe berjalan di CI untuk 7 halaman × tema terang/gelap (`e2e/06-aksesibilitas.spec.ts`, #201), wajib hijau sebelum merge sejak Desember 2026; uji pembaca layar manual belum terjadwal |

#### 3.5.4 Pemeliharaan dan portabilitas (KNF-PEL)

| ID | Kebutuhan | Status |
| --- | --- | --- |
| KNF-PEL-1 | Workflow Quality (`ci.yml`) pada push `main` dan setiap PR menjalankan lint, typecheck, uji unit dengan gerbang cakupan, pemeriksaan fondasi (pengulangan migrasi, fixture DIBI, kontrak kesegaran, anggaran ubin), build, dan smoke Range ubin lokal. | Ada |
| KNF-PEL-2 | CI juga menjalankan build. | Ada (#168) |
| KNF-PEL-3 | Setiap tiket punya jurnal niat-bukti di `docs/riwayat/jurnal/` dan memperbarui `docs/riwayat/STATUS.md`. | Ada (protokol) |
| KNF-PEL-4 | Node 22 dipin di `.nvmrc`, `engines`, dan CI. | Ada (#154) |
| KNF-PEL-5 | Cakupan baris `src/lib/**` minimal 85%; CI gagal di bawah batas itu. | Ada (`npm run test:cakupan`, #198) |
| KNF-PEL-6 | Rute API diuji dengan Supabase palsu, dan parser sumber data eksternal diuji terhadap sampel kontrak. | Ada (#196, #197) |
| KNF-PEL-7 | Uji E2E Playwright untuk lima alur kritis (lapor, cakupan staf kab, validasi laporan, peta publik, brief harian) berjalan di CI terhadap build lokal tanpa Supabase produksi. Job ini menjadi wajib setelah hijau tiga kali berturut-turut di `main`. | Ada (#201; wajib sejak hijau tiga kali berturut-turut di `main`, Desember 2026) |

### 3.6 Kebutuhan lain

- **Lokalisasi:** semua teks baru wajib ada di `messages/id.json` dan `messages/en.json`. Tanggal staf mengikuti locale (larangan `toLocaleString("id-ID")` di daftar, detail, dan calon).
- **Atribusi:** kredit foto di `public/media/CREDITS.md`, atribusi peta dasar, dan sumber lapisan (InaRISK BNPB, Geoportal Aceh) wajib tampil.
- **Integritas data resmi:** kode Tatonas, zona KRB, dan angka korban tidak boleh dikarang. Paparan model InaRISK tidak boleh disajikan sebagai korban atau dampak kejadian.

### 3.7 Kebutuhan terencana dari rencana akselerasi

Sumber: `docs/riwayat/rencana-tahapan/RENCANA_AKSELERASI.md` (#155), `RENCANA_AKSELERASI_TEMUAN_AUDIT.md` (#157), `RENCANA_TAHAPAN_BASEMAP.md` (#159), `RENCANA_TAHAPAN_BACKEND.md` (#160), `RENCANA_TAHAPAN_DATA.md` (#161), dan `RENCANA_TAHAPAN_UIUX.md` (#162). Keenam dokumen itu masuk `main` pada 1 Desember 2026. Tanggal di dokumen sumber adalah perkiraan 11–23 November dan sudah lewat, sehingga tidak disalin sebagai tenggat.

#### 3.7.1 Kendala proses (berlaku untuk semua butir)

| ID | Kendala |
| --- | --- |
| BTS-9 | Satu area kode, satu agen, satu cabang. Deskripsi PR menyebut pemilik area yang harus memberi OK (UI/UX, Backend, Data, Basemap, Analis, Koordinator). OK bot bukan GO. |
| BTS-10 | Gate UI/UX: tangkapan sebelum/sesudah pada 390 dan 1440 px, terang dan gelap, `/id` dan `/en`; LOCK setelah produksi Ready. PR tanpa UI diberi label `no-UI`. |
| BTS-11 | Gate Data: setiap angka, sumber, fixture, atau seri grafik dicocokkan dengan payload `/api/dibi/aceh` pada hari uji. Angka acuan (mis. 2.580 kejadian / 870 meninggal per 31 Oktober; payload 10 November terbaca 2.586 / 871) tidak di-hardcode. |
| BTS-12 | Gate Basemap: tanpa fallback OSM publik atau Carto, ubin ≤ 500 KB, Range 206, atribusi tampil, tanpa secret R2 di berkas atau log. |
| BTS-13 | Uji dan CI tidak terhubung ke proyek produksi `whojoxrbcdyotrpolgav`. Pembandingan migrasi dan jumlah baris memakai basis data bayangan. |

#### 3.7.2 Fondasi (fase 1)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-AKS-1 | Build gagal di Vercel harus terlihat di GitHub: workflow Quality menjalankan `npm run build` dan gagal bila build gagal. | W | Ada | A3, #168 |
| KF-AKS-2 | Aturan agen memuat klausul: repo Revitalisasi-Aceh-Tamiang tidak terkait, dan klaim GO dari bot/agen lain tidak berlaku. | W | Ada | A2, #154 |
| KF-AKS-3 | Bukti tangkapan besar dikecualikan dari unggahan deploy lewat `.vercelignore`. | S | Ada (`docs/**/*.png`) | #157 (1) |

#### 3.7.3 Otomasi P1

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-AKS-10 | Regresi visual Playwright untuk beranda, `/peta`, `/analisis-data` pada 390/1440, terang/gelap, `id`/`en`. Baseline di-commit; PR gagal bila tangkapan menyimpang. Uji memakai server lokal selama pratinjau Vercel terkunci SSO. Mencakup pemeriksaan axe-core (KNF-GUN-7). | W | Sebagian: Playwright + axe ada (#201); baseline tangkapan visual belum | P1-1, U1, B5 |
| KF-AKS-11 | CI migrasi: semua `supabase/migrations/` dijalankan pada Postgres kosong; CI gagal bila `create extension` atau `grant ... schema cron` berulang (pemicu `2BP01`). | W | Ada (`check-migration-repeats.mjs`, job "RLS dan RPC") | P1-3, K2, #195 |
| KF-AKS-12 | Monitor cron dan kesegaran: job `overlay-live-refresh` dan `weather-refresh-hourly` (dari `cron.job_run_details` dan `net._http_response`), baris `weather_forecasts` kedaluwarsa, fixture DIBI/SiPongi, ledger overlay, dan refresh Tatonas. Peringatan pada non-200 atau pelanggaran KNF-KIN-8. Tanpa membaca kolom header antrean, tanpa mencetak secret, tanpa menulis baris. | W | Sebagian: `.github/workflows/pantau-kesegaran.yml` (tiap 30 menit, tanpa secret) memeriksa 5 overlay hidup, cuaca, dan fixture DIBI/SiPongi; run merah bila basi. Bacaan `cron.job_run_details`/`net._http_response` butuh akses basis data dan belum ada | P1-4, K1, K3, D5, #157 (5) |
| KF-AKS-13 | Validasi DIBI di CI: `by_tahun` 2008–2026 lengkap tanpa null, jumlah per metrik sama dengan `totals`, nilai 0 tetap 0. | W | Ada (`check-dibi-fixture.mjs`) | P1-5, D1, D3 |
| KF-AKS-14 | Gate ubin pada PR yang menyentuh `public/tiles/**` atau `scripts/basemap/**`: ubin ≤ 500 KB, arsip < 50 MB, zoom 0–14. | W | Ada (`check-aceh-osm-budget.mjs` di Quality; ubin overlay di `check-tiles.mjs`) | P1-6, B1 |
| KF-AKS-15 | Smoke produksi baca-saja setelah deploy: Range `/tiles/aceh-osm.pmtiles` = 206, `Cache-Control: public, max-age=86400, stale-while-revalidate=604800`, tanpa permintaan OSM publik/Carto, atribusi tampil. Smoke tidak memicu deploy. | W | Sebagian: smoke Range terhadap build lokal (`smoke-local-tiles.mjs`); smoke produksi setelah deploy belum | P1-6, B2 |

#### 3.7.4 Otomasi P2

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-AKS-20 | Lint token UI: tolak hex di luar token, teks < 13 px, dan kontras status < 3:1. | S | Sebagian (`type-floor.test.ts`; lint hex belum) | P2, U7 |
| KF-AKS-21 | Uji kontrak auth dan RLS: API staf 401 tanpa login; `jawaban_json` tidak terbaca non-staf. Memakai fixture atau basis bayangan. | W | Ada | P2, K4, #195, #196 |
| KF-AKS-22 | Uji fail-closed MAGMA dan cuaca: sumber gagal menghasilkan kosong atau basi, tanpa data lama dan tanpa event rekaan. | W | Ada | P2, K5, #190, #197 |
| KF-AKS-23 | Validasi kode wilayah: buang awalan "Kota"/"Kabupaten" sebelum join; kode desa Kemendagri 2022; koordinat di luar Aceh diberi `coord_quality`, tidak dihapus. | W | Sebagian (pencocokan katalog kab, #187) | P2, D6 |
| KF-AKS-24 | Jumlah baris `kejadian_bencana`, `profil_desa`, `marker_features` sebelum dan sesudah migrasi dibandingkan di basis bayangan. | S | Direncanakan | P2, D7 |

#### 3.7.5 Otomasi P3 dan usulan

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-AKS-30 | Fixture status tiruan (AWAS, SIAGA, tertunda, kosong) hanya untuk uji visual, tanpa angka korban karangan. | O | Direncanakan | P3 |
| KF-AKS-31 | Laporan baca-saja selisih migrasi repo vs produksi, tanpa `db push`; perbaikan `docs/vercel.md` bagian 4. | S | Ada (selisih diselaraskan #179; `docs/vercel.md` diperbarui di SRS v0.4) | P3, K6 |
| KF-AKS-32 | Perbaikan marker berkoordinat salah (catatan Data: 138), hanya dari sumber terverifikasi. | S | Butuh GO | D8 |
| KF-AKS-33 | Usulan setelah P1: triage build gagal (issue/komentar otomatis), Dependabot/Renovate tanpa auto-merge, templat PR tertaut Linear `INS-xx`, changelog otomatis, laporan harian pengembangan, cek tautan/Lighthouse, dan penyelarasan Node 22 pada workflow cron. | O | Direncanakan | #155 "Usulan setelah P1" |

#### 3.7.6 Peta dasar

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-BM-1 | Re-tiling bulanan (`0 19 1 * *`, Planetiler, cek ukuran, PR `bm/retile-YYYY-MM`). PR pembuka memakai token PR agar memicu Quality. | S | Ada | B3, #169, #172 |
| KF-BM-2 | Arsip PMTiles bertanggal `aceh-osm-YYYY-MM.pmtiles` plus manifes (ukuran, sha256, tanggal ekstrak OSM, rentang zoom), di luar repo git. | S | Butuh GO (lokasi arsip) | B4 |
| KF-BM-3 | Peta dasar mengikuti tema gelap aplikasi. | S | Butuh GO | B6 |
| KF-BM-4 | Peta dasar dilayani dari Cloudflare R2 lewat `NEXT_PUBLIC_BASEMAP_PMTILES_URL`, dengan Range 206 dan CORS dari origin produksi. | O | Butuh GO (billing R2) | B7, K7 |

#### 3.7.7 Visual

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-VIS-1 | Ukuran tampilan H1 tetap 3,5rem. Nilai 4rem dari SPEK hanya dipakai bila pemilik memutuskan. | W | Ada | U0, #153 |
| KF-VIS-2 | Visual-2 hero: batang `by_tahun` 2008–2026 dari `/api/dibi/aceh` dengan skala linear; sparkline per metrik dengan batas atas = nilai tertinggi kedua × 1,15; tahun 2025 diberi tanda potong dan label; tabel `sr-only`. | W | Direncanakan | U2, D4 |
| KF-VIS-3 | Visual-3 (bento layanan + teaser peta), visual-4 (foto drone + motif kontur, maksimal satu motif per halaman, `aria-hidden`), visual-5 (PD, risiko, cuaca, sumber), dan visual-6–8 (berita, masuk, footer, nav, gerak, halaman dalam). | S | Sebagian ada (FE-70, FE-71); sisanya direncanakan | U3–U6 |
| KF-VIS-4 | Motif Pintu Aceh dan pucuk rebung hanya setelah kajian budaya dan tidak boleh mirip bendera partai. | — | Tertahan | #155, U4 |

#### 3.7.8 Keputusan yang tetap memerlukan GO pemilik

Proteksi cabang `main` (cron saat ini push langsung ke `main`, sehingga perlu allowlist bot atau pengalihan ke PR), aktivasi Bugbot, snapshot environment agen, pembersihan cabang basi, akses pratinjau Vercel ber-SSO, merge dan deploy, lokasi arsip PMTiles, tema gelap peta dasar, billing R2, kartu Linear otomasi, visual-2, dan motif budaya.

---

## 4. Verifikasi

| Metode | Perintah | Cakupan |
| --- | --- | --- |
| Uji unit dan rute (`node:test` + `tsx`) | `npm test`, `npm run test:cakupan` | `src/lib/**/*.test.ts`, `src/app/api/**/*.test.ts` (Supabase palsu), `scripts/**/*.test.mjs`: matriks otorisasi, inventaris attack-surface, kontrak overlay dan sumber eksternal, Juklak, Destana, visual. Gerbang cakupan 85% untuk `src/lib/**` |
| Uji RLS dan RPC | `npm run test:db` (butuh `DATABASE_URL_TEST`) | Semua migrasi dijalankan di Postgres kosong, persona per peran, snapshot kebijakan (`supabase/tests/`) |
| Uji E2E dan aksesibilitas | `npm run test:e2e` | Lima alur kritis dan axe di `e2e/`. Workflow manual `e2e-preview.yml` untuk URL pratinjau, dengan alur tulis hanya terhadap Supabase non-produksi |
| Pemeriksaan fondasi | `node scripts/ci/check-*.mjs` | Pengulangan migrasi, fixture DIBI, kontrak kesegaran, anggaran ubin |
| Naskah penerimaan analis | — | `docs/riwayat/jurnal/AN-*.md`, misalnya AN-9 (produksi G2–G5) dan AN-18 (loop overlay) |
| Inspeksi UI | — | Setiap perubahan UI dicek di `/id/...` dan padanan `/en/...`, termasuk keadaan kosong dan gagal |
| Tinjauan kode | — | Wajib setelah fitur besar atau perbaikan peta, cache, Vercel, atau data (`docs/agents/skills/requesting-code-review`) |

Matriks ketertelusuran: kolom **Jejak** di §3.2 menautkan setiap KF ke tiket, PR, dan berkas. Tiket baru menambahkan ID KF/KNF ke jurnalnya.

---

## 5. Cacat terbuka terhadap kebutuhan berstatus "Ada"

Sumber awal: bug hunt seluruh codebase 30 November 2026 (temuan yang direproduksi dengan tes gagal **dan** lolos uji silang). Dua bug hunt 1 Desember 2026 dan perbaikannya (PR #186–#200) menutup sebagian besar daftar v0.3. Status di bawah dicek ulang terhadap kode `main` per 2 Desember 2026, lalu diperbarui setelah #206. Laporan lengkap ada di folder kerja proyek (tidak masuk git).

### 5.1 Masih terbuka

Tidak ada. Tujuh cacat yang terbuka di v0.4 ditutup oleh #206 (lihat §5.3).

### 5.2 Belum dicek ulang

Tidak ada. Tiga cacat yang belum dicek ulang di v0.5 dibuktikan masih ada dengan tes yang gagal, lalu ditutup pada Desember 2026 (lihat §5.3).

### 5.3 Tertutup sejak v0.3

| Cacat | Ditutup oleh |
| --- | --- |
| BMKG TEWS: satu feed gagal dan feed lain tanpa gempa Aceh tercatat sebagai sepi sah (P5-01) | Desember 2026: hasil kosong dari sebagian feed dianggap gagal, cache lama tetap (`fetchBmkgTews`, tes di `sumber-eksternal.test.ts`) |
| Validator LLM Tanggapi meloloskan angka korban di luar jendela 3 kata atau ditulis terbilang (P8-02) | Desember 2026: angka digit atau terbilang satu kalimat dengan kata korban ditolak bila tidak ada di sumber (`validate.ts`) |
| Konteks live Tanggapi di server selalu "tertunda" karena `fetch` relatif (P8-04) | Desember 2026: `/api/panduan/ask` meneruskan origin permintaan ke `loadGuideContext` |
| Cron overlay berurutan tanpa batas waktu total, lapisan terakhir/purge/revalidasi bisa tidak berjalan (P5-06, High) | #206: `refreshAllOverlayLive` serentak + batas 40 detik per lapisan |
| `/api/stats/live` menyajikan fallback karangan "3 kejadian aktif" (P7-04, High) | #206: fallback `null`, Tanggapi menganggapnya tidak tersedia |
| Regex penyaring berjalan atas seluruh body sebelum dipotong 160 karakter (P8-01, High) | #206: proses dibatasi 1000 karakter, token terpotong dibuang |
| Pemilahan "Aceh" memakai bbox sehingga Langkat ikut masuk (P5-04, Medium) | #206: `isInsideAcehWilayah` untuk BMKG, MAGMA, Sipongi, Tatonas |
| Filter KRB Pidie ikut menghitung Pidie Jaya (P9-01, Medium) | #206: nama dicocokkan utuh |
| Calon yang ditolak muncul lagi tiap siklus cron (P5-03, Medium) | #206: dedup membandingkan `penyebab_ringkas`, bukan `updated_at` overlay |
| Metadata video MP4/MOV tidak dibuang (P4-06, Low) | #206: `strip-video-meta.ts` |
| Upsert peringatan maritim gagal tetapi status `ok` (P6-02); galat tulis cache maritim senyap (P5-05) | #170, #190 |
| Slot cuaca "terkini" tergeser hingga 7 jam di server UTC (P6-01) | #190 |
| GC media hanya membaca 1000 laporan (P4-05) | #175, keyset #192 |
| Daily Brief: berhenti di 50 pelanggan (P7-01), Tatonas AMAN dihitung melewati ambang (P7-03), jendela gempa hari kalender (P7-05), kiriman ganda (P7-02) | #170, #190, #200 |
| Nomor telepon/NIK berpemisah lolos penyaring PII (P8-03) | #191 |
| Verifikasi dan tulis kejadian lintas kab (P2-01 sampai P2-04); RLS tabel SIK hanya `is_staff()` | #166, #176, #186 |
| PKD `final` dikirim ulang desa lain (P2-06); peran `admin` lama ditolak (P2-07) | #166, #186 |
| Rekap statis menjumlah ganda luka dari baris berbeda (P3-01, P3-02); null menjadi 0 di paket SDB (P3-03) | #187, #199 |
| Tanggal/jam kejadian operasional tampil dalam UTC (P2-09) | #166, #190 |
| Undang ulang menghapus undangan lama (P1-01) | #188 |
| Mematikan lapisan marker terakhir mengembalikan lapisan bawaan (P10-01) | #192 |
| Baris PII pelapor yatim saat insert laporan gagal (P4-07) | #189 |

Temuan bug hunt 1 Desember 2026 yang lain (kode A/B/C dan P1–P7 baru) dilacak di rencana perbaikan bug pemilik dan PR #186–#200, bukan di sini.

## 6. Isu terbuka (perlu keputusan pemilik)

1. Kebijakan PDP dan retensi laporan/PII (KNF-KAM-7, §3.4).
2. Paket backup Supabase: pastikan backup harian aktif untuk KNF-AND-7, dan putuskan apakah PITR diaktifkan.
3. Pemantau uptime eksternal untuk KNF-AND-5 belum dipilih.
4. Pratinjau Vercel memakai Supabase produksi (`NEXT_PUBLIC_SUPABASE_URL` disetel untuk Preview dan Production). Alur E2E yang menulis data butuh proyek Supabase non-produksi (#201). Sejak Desember 2026 klien service role menolak bekerja di pratinjau yang menunjuk produksi (`isPreviewOnProductionSupabase`), jadi kirim laporan warga dan penulisan lain yang memakai service role gagal tertutup di pratinjau. Penulisan yang memakai sesi staf sendiri (klien ber-RLS, misalnya `createServiceClient() ?? auth.supabase` di rute SIK) tetap sampai ke produksi bila staf masuk di pratinjau. Penutup penuhnya tetap env Preview yang diarahkan ke proyek non-produksi.
5. Selisih rencana dan kode: rencana U2 menyebut enam sparkline, sedangkan uji `fe-67-visual-2.test.ts` di `main` mengunci lima sparkline dan ubin Hilang kosong. Butuh keputusan UI/UX + Data sebelum KF-VIS-2 dikode.
6. DATA-4 menunggu jawaban tertulis penyedia Tatonas.
7. Kebutuhan G32 (AI Daily Brief): perlu naskah sebelum dikode.
8. Akses resmi data maritim BMKG (`kontak.maritim@bmkg.go.id`), agar tidak bergantung pada halaman publik `www.bmkg.go.id` (§2.5).

Keputusan yang sudah diambil dan tidak perlu diangkat lagi: perlindungan kata sandi bocor (leaked-password protection) Supabase tidak diaktifkan (1 Desember 2026); satuan kerugian paparan InaRISK adalah juta rupiah (1 Desember 2026); rencana akselerasi #155, #157, #159–#162 sudah di-merge.

## Riwayat revisi

| Versi | Tanggal | Perubahan |
| --- | --- | --- |
| 0.1 | 30 November 2026 | Draf pertama as-built dari kode dan STATUS.md |
| 0.2 | 30 November 2026 | Menetapkan target kinerja, ketersediaan (uptime, RTO, RPO), dan WCAG 2.1 AA; menambah §3.7 dari rencana akselerasi; `pg_cron` BE-78/BE-83 ditandai aktif; cron WhatsApp laporan dikeluarkan dari lingkup |
| 0.3 | 30 November 2026 | Menambah §5 cacat terbuka dari bug hunt yang lolos uji silang; koreksi KF-LAP-4 (video belum dibersihkan metadatanya) |
| 0.4 | 2 Desember 2026 | Menyelaraskan dengan PR #165–#203: penjadwalan `pg_cron` untuk Daily Brief dan GC media, RLS per modul dan kab, laporan transaksional dan karantina video, sumber BMKG maritim dan MAGMA baru, lapisan InaRISK dan wilayah sungai, uji RLS/E2E/cakupan di CI. Status §3.7 diperbarui. §5 dicek ulang ke kode: 7 cacat masih terbuka, 3 belum dicek ulang, sisanya tertutup. Rujukan berkas yang pindah ke `docs/riwayat/` dan `docs/agents/` diperbaiki |
| 0.5 | 2 Desember 2026 | Tujuh cacat §5.1 ditutup oleh #206 (P5-06, P7-04, P8-01, P5-04, P9-01, P5-03, P4-06); KF-ING-1, KF-KEJ-7, KF-LAP-4, KF-DAT-2, KF-PAN-2, KNF-AND-1, dan BTS-4 diperbarui. Isu §6 butir 9 dihapus |
