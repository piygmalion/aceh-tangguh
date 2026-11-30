# Spesifikasi Kebutuhan Perangkat Lunak (SRS) — SIK Aceh

Sistem Informasi Kebencanaan Aceh

| Butir | Isi |
| --- | --- |
| Versi | 0.3 (draf untuk tinjauan pemilik) |
| Tanggal | 30 November 2026 |
| Pemilik | Pygmalion Indonesia |
| Struktur | Mengikuti ISO/IEC/IEEE 29148:2018, bagian SRS |
| Dasar | Kode di cabang `main` per 30 November 2026, `docs/pengembangan/STATUS.md`, brief `00-protokol.md` sampai `07-konsep-caching.md`, rencana akselerasi PR draf #155, #157, #159–#162 |

Dokumen ini adalah SRS **as-built** ditambah kebutuhan **terencana**. Bagian 3.2–3.6 menuliskan kebutuhan yang sudah diwujudkan kode atau tercatat tertahan/draf. Bagian 3.7 memuat kebutuhan dari rencana akselerasi 11 November 2026. Target kinerja, ketersediaan, dan aksesibilitas ditetapkan 30 November 2026 atas instruksi pemilik (§3.3, §3.5.2, §3.5.3).

---

## 1. Pendahuluan

### 1.1 Tujuan

SRS ini menjadi acuan tunggal kebutuhan SIK Aceh bagi pemilik, koordinator, keempat agen wilayah (data, backend, frontend, analis), dan peninjau. Setiap tiket baru di `docs/pengembangan/jurnal/` sebaiknya merujuk ID kebutuhan di sini.

### 1.2 Lingkup produk

SIK Aceh adalah portal web kebencanaan untuk Provinsi Aceh (kode provinsi `11`, 23 kabupaten/kota). Fungsinya:

1. Menyajikan informasi publik: peta risiko dan kejadian, peringatan dini, data dan analisis bencana, anggaran, publikasi, Destana, nomor penting, pelatihan, dan mitra.
2. Menerima laporan masyarakat (kejadian dan penanganan) dengan perlindungan data pribadi.
3. Menyediakan konsol staf BPBA dan kabupaten/kota untuk pengelolaan data kejadian dan dampak sesuai **Juklak BNPB No. 7 Tahun 2023** (Standar Data Kejadian dan Dampak Bencana), moderasi laporan, Satu Data Bencana (SDB) daerah, Destana, logistik, rehabilitasi-rekonstruksi, disabilitas, CMS, dan Daily Brief.

Di luar lingkup:

- Pengiriman (POST) data ke sistem nasional BNPB (`data.bnpb.go.id`). Dilarang sampai ada keputusan tertulis.
- Bagian P2 Juklak.
- Pemodelan dampak berbasis PAGER/OpenQuake, dan angka korban yang diturunkan dari skor IRBI.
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
| L0–L3 | Lapisan cache: fixture, Postgres, Next Data Cache, browser (`07-konsep-caching.md`) |
| PII | Data pribadi pelapor (nama, NIK, telepon, email, kontak darurat) |
| R3P | Rencana Rehabilitasi dan Rekonstruksi Pascabencana |
| IRBI / KRB | Indeks Risiko Bencana Indonesia / Kawasan Rawan Bencana |

### 1.4 Rujukan

- `AGENTS.md`, `.cursor/rules/guardrails.mdc`
- `docs/pengembangan/00-protokol.md` sampai `07-konsep-caching.md`, `STATUS.md`
- `docs/pengembangan/visual/SPEK-TERKUNCI.md`
- `docs/vercel.md`, `docs/admin-setup.md`, `docs/laporan-production.md`, `docs/basemap.md`
- `supabase/migrations/*.sql`
- Juklak BNPB No. 7 Tahun 2023 (`src/lib/sik/juklak.ts`)

### 1.5 Konvensi ID kebutuhan

- `KF-<modul>-<n>`: kebutuhan fungsional.
- `KNF-<kategori>-<n>`: kebutuhan non-fungsional.
- `BTS-<n>`: batasan desain.
- Prioritas: **W** (wajib), **S** (sebaiknya), **O** (opsional).
- Status: **Ada** (terimplementasi di `main`), **Draf** (PR atau tiket draf), **Tertahan** (menunggu pihak luar), **TBD** (menunggu keputusan pemilik).

---

## 2. Deskripsi umum

### 2.1 Perspektif produk

SIK Aceh adalah aplikasi Next.js 14 (App Router) yang berjalan di Vercel region `sin1`. Basis data, autentikasi, dan penyimpanan memakai Supabase (proyek `whojoxrbcdyotrpolgav`). Geometri disimpan sebagai berkas di `public/fixtures` dan `public/tiles` (PMTiles), bukan PostGIS. Penyegaran overlay hidup dan cuaca dijadwalkan `pg_cron` di Supabase sebagai penjadwal primer (BE-78, BE-83; aktif di produksi). Tugas berkala lain (DIBI, SiPongi, Daily Brief, GC media) dijalankan GitHub Actions, yang juga menjadi cadangan overlay dan cuaca.

```
Hulu publik (BMKG, MAGMA, Sipongi, Tatonas, DIBI, InaRISK, NASA, Open-Meteo)
      │ cron / skrip ingest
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
| Publik | — (anonim) | Membaca portal, mengirim laporan, bertanya ke Panduan |
| Super admin | `super_admin` | Semua modul, termasuk CMS, database, dan manajemen staf |
| Operator provinsi | `admin_provinsi` (`admin` lama dinormalkan ke sini) | Operasi provinsi, kunci data statis Juklak, Daily Brief |
| Operator kab/kota | `admin_kabkota` | Operasi terbatas pada kab/kota di profilnya (fail-closed) |
| Operator desa | `admin_desa` | Modul Destana |
| Penilai PKD | `penilai_pkd` | Penilaian Destana |
| Admin RR | `admin_rr` | Modul rehabilitasi-rekonstruksi |
| Pimpinan | — (tautan `/brief/[ymd]`) | Membaca Daily Brief |

### 2.3 Lingkungan operasi

- Peramban modern desktop dan seluler. Lebar acuan 390 px dan 1440 px (jurnal FE-72 sampai FE-75).
- Node 22, Next.js 14.2.35, React 18, TypeScript.
- Vercel (`npm ci`, `npm run build`), Supabase, Upstash Redis untuk rate limit terdistribusi (opsional), dan GitHub Actions.

### 2.4 Batasan desain dan implementasi

| ID | Batasan |
| --- | --- |
| BTS-1 | Bahasa tampilan `id` (bawaan) dan `en`, prefiks locale selalu ada. Path terlokalisasi di `src/i18n/routing.ts`. |
| BTS-2 | Merek tampilan adalah **SIK Aceh**. Nama repo, paket, domain `aceh-tangguh.vercel.app`, nama env, skema, dan rute tidak diganti. |
| BTS-3 | Migrasi yang sudah ada tidak disunting. SQL baru hanya dengan persetujuan tertulis di PR. |
| BTS-4 | Geometri tidak memakai PostGIS. Batas Aceh memakai batas administratif, bukan bbox. |
| BTS-5 | Visual Peudeung v2 terkunci: Plus Jakarta Sans, `--merah-peudeung #c8102e`, lantai huruf 13 px, warna status peta (aman `#10b981`, waspada `#fbbf24`, siaga `#f97316`, awas `#c8102e`). |
| BTS-6 | Tidak ada deploy GitHub Pages. `STATIC_EXPORT`, `GITHUB_PAGES`, dan `NEXT_PUBLIC_BASE_PATH` tidak disetel di Vercel. |
| BTS-7 | Secret hanya di server (Vercel env, Supabase Vault). Nilai secret tidak pernah masuk git atau dokumen. |
| BTS-8 | Agen hanya membuka PR. Merge, deploy, dan auto-merge memerlukan GO pemilik. |

### 2.5 Asumsi dan ketergantungan

- Hulu publik (BMKG, MAGMA, Sipongi, DIBI, InaRISK, NASA GIBS/FIRMS) tersedia tanpa kontrak SLA. Kegagalan hulu harus terlihat sebagai basi atau 503, bukan data kosong.
- Target RPO basis data (§3.5.2) mengandaikan backup harian Supabase aktif pada paket proyek. Target RPO yang lebih ketat memerlukan Point-in-Time Recovery (keputusan biaya pemilik).
- Pemetaan `loggerKind` Tatonas bergantung pada jawaban tertulis penyedia (AN-3, DATA-4 **Tertahan**).
- Profil staf kab/kota harus diisi operator sebelum akun dipakai (G16).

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
| `/analisis-data` | `/disaster-analysis` | Analisis ancaman, IRBI, KRB, histori, proyeksi dampak |
| `/anggaran-bencana` | `/disaster-budget` | Anggaran kebencanaan |
| `/publikasi` | `/publications` | Publikasi dan kegiatan |
| `/sumber-data` | `/data-sources` | Katalog sumber (`src/lib/data-sources.ts`) |
| `/metodologi` | `/methodology` | Metodologi |
| `/destana` | `/destana` | Program Destana |
| `/nomor-penting` | `/emergency-contacts` | Nomor layanan darurat |
| `/pelatihan` | `/training` | Edukasi dan pelatihan |
| `/mitra` | `/partners` | Mitra kebencanaan |
| `/brief/[ymd]` | sama | Daily Brief pimpinan |

#### 3.1.2 Antarmuka pengguna — konsol staf (`/admin/...`)

`login`, `set-password`, `denied`, `operasi` (dasbor), `moderasi`, `sik/kejadian` (daftar, `baru`, `calon`, `[id]`, `[id]/cetak`), `sik/sdb`, `sik/master`, `sik/logistik`, `sik/destana`, `sik/rehab`, `sik/disabilitas`, `sik/publik`, `cms` (`publikasi`, `kejadian`), `database`, `staf`, `daily-brief`, `anggaran`.

#### 3.1.3 Antarmuka perangkat lunak

| Sistem | Arah | Pemakaian |
| --- | --- | --- |
| Supabase Postgres, Auth, Storage | baca/tulis | Data inti, sesi staf, media |
| BMKG (gempa, cuaca, maritim) | baca | Overlay hidup, peringatan dini, cuaca |
| MAGMA (PVMBG) | baca | Status gunung api |
| SiPongi (KLHK) | baca | Titik panas |
| Tatonas | baca | Monitoring perangkat (sebagian tertahan) |
| DIBI BNPB | baca | Rekap kejadian historis |
| InaRISK | baca | Patahan dan raster bahaya |
| NASA GIBS / FIRMS | baca | Konteks satelit NRT (visual saja) |
| Open-Meteo / WeatherNext | baca | Lapisan cuaca inovasi, terpisah dari BMKG resmi |
| WhatsApp | kirim | Notifikasi laporan dan Daily Brief |
| Penyedia LLM (OpenAI, Gemini, Grok) | kirim | Jawaban Panduan, digerbang `llm-gate` |
| Upstash Redis | baca/tulis | Rate limit terdistribusi |

#### 3.1.4 Antarmuka komunikasi

- HTTPS saja. API JSON di `/api/*`.
- Cron dipanggil dengan bearer secret (`OVERLAY_CRON_SECRET`, `DAILY_BRIEF_CRON_SECRET`, dan secret cuaca). Hanya nama yang dicatat.
- Mutasi staf memeriksa origin (`src/lib/security/origin.ts`).

### 3.2 Kebutuhan fungsional

#### 3.2.1 Beranda dan navigasi (BER)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-BER-1 | Sistem menampilkan beranda dengan hero, pita angka, dan urutan kartu menurut tingkat SIAGA. | W | Ada | FE-62, FE-67, FE-68 |
| KF-BER-2 | Sistem menampilkan kartu Peringatan Dini dengan urutan segar sebelum basi dan baris "+N lainnya". | W | Ada | FE-77, `peringatan-bento-rows.ts` |
| KF-BER-3 | Kartu cuaca menampilkan keadaan "tidak tersedia" bila cache basi atau gagal, bukan data lama sebagai data terkini. | W | Ada | FE-76, BE-79 |
| KF-BER-4 | Navigasi, footer, dan semua teks tersedia dalam `id` dan `en`. | W | Ada | `messages/*.json` |

#### 3.2.2 Peta operasional (PETA)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-PETA-1 | Sistem merender peta MapLibre dengan peta dasar PMTiles milik sendiri, tanpa ubin Carto atau OSM publik. | W | Ada | BM-fallback, `basemap.ts` |
| KF-PETA-2 | Pengguna dapat menyalakan dan mematikan lapisan dari katalog (fasilitas, infrastruktur, laporan, R3P, IRBI, KRB, overlay hidup). | W | Ada | `map-layers-catalog.ts`, `/api/layers/*` |
| KF-PETA-3 | Status lapisan, fitur terpilih, dan lapisan overlay tersinkron ke URL dengan `history.replaceState`. | W | Ada | FE-2, `map-url-sync.ts` |
| KF-PETA-4 | Overlay hidup yang gagal tanpa baris menghasilkan 503 dan UI gagal. Keadaan sepi yang sah menghasilkan 200 kosong tanpa `stale`. | W | Ada | AN-5, BE-8, FE-3 |
| KF-PETA-5 | Marker diklaster dengan cincin dan hierarki kab/kec/desa. | S | Ada | FE-55 |
| KF-PETA-6 | Klik fitur membuka kartu titik. Desa berkode 10 digit menampilkan profil area dan CTA Tanggapi. | S | Ada | FE-37, `feature-card*.ts` |
| KF-PETA-7 | Di seluler, peta memakai lembar bawah, laci lapisan, dan popup yang dijepit ke area peta bebas. | W | Ada | FE-72 sampai FE-75 |
| KF-PETA-8 | Lapisan satelit NASA GIBS/FIRMS hanya untuk konteks visual dan tidak memicu calon, PD, atau Daily Brief. | W | Ada | G37 |
| KF-PETA-9 | Re-tiling peta dasar bulanan lewat CI. | O | Draf | PR #151 |

#### 3.2.3 Peringatan dini (PD)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-PD-1 | Sistem menyajikan ringkasan PD dari overlay L1: gempa BMKG, MAGMA, SiPongi, maritim, dan Tatonas. | W | Ada | `/api/peringatan-dini/*`, ECC-C1 |
| KF-PD-2 | MAGMA fail-closed: bila basi, sistem tidak menampilkan gempa dari cache dan memberi kode alasan (`expired`, dll.). | W | Ada | BE-74 sampai BE-77 |
| KF-PD-3 | Kartu PD maritim bersumber dari buletin BMKG dan tidak menulis ke `overlay_live_features`. | W | Ada / naskah AN-36 siap-kode | G34 |
| KF-PD-4 | Pemetaan `loggerKind` Tatonas ke jenis perangkat. | W | **Tertahan** | DATA-4, AN-3 |

#### 3.2.4 Laporan masyarakat (LAP)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-LAP-1 | Publik dapat mengirim laporan kejadian berisi identitas (nama 2–120 karakter, NIK 16 digit, telepon/email opsional), lokasi (lat 1,5–6,5; lon 95–98,5; kab wajib; kec/desa opsional), jenis bencana, jawaban kuesioner, addendum ≤500 karakter, dan persetujuan wajib. | W | Ada | `src/lib/laporan/schemas.ts` |
| KF-LAP-2 | Publik dapat mengirim laporan penanganan berisi tipe, tanggal, fase (`tanggap_darurat`, `penanganan`, `rehabilitasi`), status kebutuhan sisa, deskripsi 50–5000 karakter, pelaku, jenis bantuan, estimasi penerima, dan rating 1–5. | W | Ada | idem |
| KF-LAP-3 | Formulir menyediakan cascade kab → kec → desa dan pengambilan lokasi GPS. | W | Ada | FE-56, `wilayah-cascade.ts`, `gps-lokasi.ts` |
| KF-LAP-4 | Publik dapat mengunggah foto atau video ≤10 MB. Jenis berkas divalidasi lewat magic bytes. Metadata (EXIF/GPS) dibuang dari JPEG, PNG, dan WebP; video MP4/MOV belum dibersihkan (cacat P4-06, Low). | W | Ada | BE-2, `magic-bytes.ts`, `strip-image-meta.ts` |
| KF-LAP-5 | Setiap laporan memperoleh nomor laporan dan status: `draft`, `submitted`, `in_review`, `approved`, `rejected`, `needs_info`, `archived`. | W | Ada | `status.ts` |
| KF-LAP-6 | Laporan yang disetujui tampil di peta tanpa PII. Anon hanya membaca kolom publik. | W | Ada | `KEJADIAN_PUBLIC_COLUMNS` |
| KF-LAP-7 | Media laporan yatim dibersihkan oleh cron GC. | S | Ada | `laporan-media-gc.yml` |
| KF-LAP-8 | Cron dan otomasi WhatsApp laporan (`laporan-wa.yml`, `LAPORAN_WA_URL`). Kode antrean `notifikasi_wa` masih ada di repo, tetapi variabel tidak diisi dan fitur ini tidak dikembangkan, dipantau, atau dijadikan backlog. | — | **Di luar lingkup** (keputusan pemilik 11 November 2026, 01.02 WIB) | #155, #157 |

#### 3.2.5 Moderasi (MOD)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-MOD-1 | Staf dapat meninjau laporan dan mengubah statusnya. | W | Ada | `/admin/moderasi`, `/api/admin/laporan` |
| KF-MOD-2 | `admin_kabkota` hanya melihat laporan di kab/kotanya. `reports` warisan menghasilkan 403 untuk kab. | W | Ada | G17, `laporan-scope.ts` |
| KF-MOD-3 | PII hanya terbaca oleh peran `is_ops()` lewat RLS. | W | Ada | BE-5 |

#### 3.2.6 Kejadian dan dampak Juklak (KEJ)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-KEJ-1 | Staf dapat membuat, membaca, dan mengubah kejadian dengan KIB (sumber `lokasi`, `episentrum`, atau `laut`) dan nomor dari `next_kejadian_nomor`. | W | Ada | `juklak.ts`, `/api/sik/kejadian` |
| KF-KEJ-2 | Kejadian memiliki fase data `dinamis` → `diajukan` → `statis`. Hanya operator provinsi yang dapat mengunci dan membuka data statis. | W | Ada | `canLockStatis` |
| KF-KEJ-3 | Staf mencatat dampak, rincian kerugian (sawah, lahan, kebun, jalan, jembatan, dll.), kaji pengungsian, dan validasi. | W | Ada | `/api/sik/kejadian/[id]/*` |
| KF-KEJ-4 | Sistem menghasilkan peringatan dinamis bila ambang Juklak terlewati. | W | Ada | BE-10 |
| KF-KEJ-5 | Daftar kejadian mendukung pencarian dan filter di URL, serta pager jendela. | S | Ada | FE-52, FE-54 |
| KF-KEJ-6 | Detail kejadian dapat dicetak. | S | Ada | `[id]/cetak` |
| KF-KEJ-7 | Sinyal overlay menjadi calon kejadian. Staf menerima atau menolak, dan calon tanpa wilayah disembunyikan dari kab. | W | Ada | BE-6, FE-8, G16 |
| KF-KEJ-8 | Operasi DELETE kejadian dan GET dampak dibatasi otorisasi (`authorizeKejadianDelete`, `authorizeDampakRead`). | W | Ada | G1, AN-1 |

#### 3.2.7 Satu Data Bencana daerah (SDB)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-SDB-1 | Staf mengelola katalog SDB, jadwal kirim, dan validasi. | W | Ada | DATA-5, BE-9, FE-9 |
| KF-SDB-2 | Sistem menyusun paket SDB per kejadian. | S | Ada | `/api/sik/kejadian/[id]/sdb-paket` |
| KF-SDB-3 | Pengiriman ke sistem nasional. | — | **Di luar lingkup** | Larangan POST nasional |

#### 3.2.8 Destana (DES)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-DES-1 | Sistem mendukung dua instrumen: SI dan 17 aktivitas, dengan label transisi. | W | Ada | AN-7, DATA-6, BE-12, FE-13 |
| KF-DES-2 | Penilai PKD menilai desa. Rumus PKD tidak diubah dari sumber. | W | Ada | `pkd.ts` |
| KF-DES-3 | Halaman publik Destana tersedia dwibahasa dengan keadaan kosong dan skeleton. | W | Ada | FE-14, FE-36 |

#### 3.2.9 Modul staf lain (OPS)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-OPS-1 | Dasbor operasi menampilkan alur modul, petunjuk volume, dan keadaan kosong. | W | Ada | FE-59 |
| KF-OPS-2 | Modul logistik, master, rehab (R3P), disabilitas, dan publik (pelatihan) tersedia sesuai matriks peran (§3.2.11). | W | Ada | `/admin/sik/*` |
| KF-OPS-3 | CMS staf untuk publikasi dan kejadian, termasuk unggah foto sampul ke `cms-media`. | W | Ada | G36 |
| KF-OPS-4 | Anggaran dan pemulihan hanya untuk staf (RLS staf). | W | Ada | FE-61, `20261001_staff_only_anggaran_rls.sql` |

#### 3.2.10 Data dan analisis publik (DAT)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-DAT-1 | Halaman Data bencana menampilkan rekap DIBI Aceh dan kejadian SIK tanpa menjumlahkan sumber yang berbeda. | W | Ada | G20 |
| KF-DAT-2 | Halaman Analisis menampilkan IRBI 2025 dan KRB per kab tanpa menjumlahkan skor ke KPI dan tanpa mengarang zona KRB. | W | Ada | G23 |
| KF-DAT-3 | Proyeksi dampak bersifat empiris dari histori kejadian, tanpa model PAGER/OpenQuake. | W | Ada | G24, `proyeksi-dampak.ts` |
| KF-DAT-4 | Katalog sumber data menampilkan setiap sumber dengan label tampilan sesuai aturan merek. | W | Ada | `data-sources.ts`, `sumber-label.ts` |

#### 3.2.11 Akun, peran, dan otorisasi (AUT)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-AUT-1 | Staf masuk dengan Supabase Auth. Akun baru diundang lewat email dan menetapkan kata sandi. Undangan dapat dikirim ulang. | W | Ada | `email-invite.ts`, `/admin/set-password` |
| KF-AUT-2 | Akses modul mengikuti matriks bawaan di bawah, yang dapat ditimpa per peran oleh tabel `admin_role_modules`. | W | Ada | `roles.ts`, `20260927_admin_role_modules.sql` |
| KF-AUT-3 | `admin_kabkota` tanpa profil kab ditolak (fail-closed). Sumber daya disaring menurut matriks AN-20. | W | Ada | G16 |
| KF-AUT-4 | Super admin mengelola staf. Kode kab untuk `admin_kabkota` unik. | W | Ada | G18, `20260923_admin_kabkota_kode_unique.sql` |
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
| KF-DB-1 | Sistem menyusun Daily Brief situasi (compose v2) dari umpan hidup dan menerbitkannya di `/brief/[ymd]`. | W | Ada | AN-55, BE-39, FE-58 |
| KF-DB-2 | Staf mengelola daftar pelanggan dan arsip brief. Brief dikirim lewat WhatsApp. | W | Ada | `/api/admin/daily-brief/*` |
| KF-DB-3 | Penjadwalan brief lewat `pg_cron`. | S | Draf | PR #163 |
| KF-DB-4 | Penyusunan brief berbantuan AI. | O | TBD | G32, naskah belum ada |

#### 3.2.13 Panduan / asisten (PAN)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-PAN-1 | Publik dapat bertanya. Sistem mencocokkan FAQ/knowledge terlebih dahulu, lalu memakai LLM bila gerbang mengizinkan. | S | Ada | `src/lib/panduan/*` |
| KF-PAN-2 | Pertanyaan yang tak terjawab dicatat untuk kurasi FAQ. | S | Ada | `/api/panduan/unknown` |
| KF-PAN-3 | Panduan menyediakan tur halaman dan pintasan ke Tanggapi. | O | Ada | `tour-steps.ts`, `open-tanggapi.ts` |

#### 3.2.14 Ingest dan penyegaran data (ING)

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-ING-1 | Overlay hidup disegarkan cron ke L1 dengan `expires_at` dan ledger `overlay_live_refresh`. GET publik hanya SELECT. | W | Ada | BE-4, BE-14, BE-16 |
| KF-ING-2 | `pg_cron` job `overlay-live-refresh` (`*/15 * * * *`) menjadi penjadwal primer overlay, dengan GitHub Actions sebagai cadangan. Job tidak memanggil rute bila secret Vault kosong. | W | Ada (diterapkan 29 Oktober 2026, diverifikasi 30 November 2026) | BE-78 |
| KF-ING-3 | Cache cuaca BMKG disegarkan dengan TTL 4 jam. `pg_cron` job `weather-refresh-hourly` (`7 * * * *`) menjadi penjadwal primer, dengan GitHub Actions tiap 6 jam sebagai cadangan. | W | Ada (diterapkan 29 Oktober 2026, diverifikasi 30 November 2026) | BE-81, BE-83 |
| KF-ING-4 | Fixture DIBI dan SiPongi disegarkan otomatis lewat commit bot. | W | Ada | `dibi-refresh.yml`, `sipongi-refresh.yml` |
| KF-ING-5 | Ingest memvalidasi checksum dan ambang ETL sebelum menulis. | W | Ada | DATA-2 |
| KF-ING-6 | Baris overlay kedaluwarsa dipurge oleh fungsi yang tidak dapat dieksekusi anon. | W | Ada | DATA-1, G11 |

### 3.3 Kebutuhan kinerja

| ID | Kebutuhan | Status |
| --- | --- | --- |
| KNF-KIN-1 | Data publik dibaca melalui lapisan cache L1 → L2 (`unstable_cache` + `revalidateTag` setelah tulis) → L3 (TanStack Query). Hulu tidak dipanggil pada jalur GET publik. | Ada |
| KNF-KIN-2 | Peta memakai PMTiles dan LOD (R3P per kab, distribusi desa) agar tidak memuat seluruh geometri desa sekaligus. | Ada |
| KNF-KIN-3 | Core Web Vitals halaman publik (beranda, `/peta`, `/data-bencana`, `/analisis-data`) pada persentil ke-75 perangkat seluler: LCP ≤ 2,5 detik, INP ≤ 200 ms, CLS ≤ 0,1. | Ditetapkan |
| KNF-KIN-4 | Lighthouse seluler (profil bawaan, server produksi lokal `npm run build && npm run start`): skor Performance ≥ 80 untuk beranda dan halaman data, ≥ 70 untuk `/peta`. | Ditetapkan |
| KNF-KIN-5 | Peta `/peta` siap berinteraksi (peta dasar dan lapisan bawaan terlihat) ≤ 4 detik pada profil 4G Lighthouse. Ubin PMTiles ≤ 500 KB per ubin dan arsip < 50 MB (gate B1). | Ditetapkan |
| KNF-KIN-6 | Waktu respons API pada p95 dari region `sin1`: GET publik yang dilayani cache L2 ≤ 500 ms; GET staf dan GET publik tanpa cache ≤ 1,5 detik; POST laporan (tanpa unggah berkas) ≤ 2 detik. | Ditetapkan |
| KNF-KIN-7 | Uji beban sebelum rilis besar: 100 pengguna serentak pada beranda dan `/peta` selama 10 menit tanpa respons 5xx di luar 503 overlay yang sah, dengan p95 tetap memenuhi KNF-KIN-6. | Ditetapkan |
| KNF-KIN-8 | Kesegaran data: overlay hidup ≤ 30 menit sejak tulis terakhir (dua siklus `pg_cron`); cache cuaca ≤ 4 jam (TTL); fixture DIBI dan SiPongi ≤ 3 hari kerja. Data yang melewati batas ini wajib ditandai basi (KNF-AND-2). | Ditetapkan |

### 3.4 Kebutuhan basis data logis

- Skema didefinisikan oleh migrasi `supabase/migrations/20260823_*` sampai `20261029_*`. Kelompok utamanya: laporan, profil desa, peta (`map_layers`, `area_feature_meta`, marker), overlay (`overlay_live_features`, ledger, calon), SIK operasional dan Juklak, SDB, Destana, CMS, admin/peran, cuaca, Daily Brief, dan anggaran.
- Semua tabel memakai RLS. Tulisan publik melewati service role di server.
- Retensi: overlay memakai `expires_at` dan purge. Retensi laporan dan PII **TBD**.

### 3.5 Atribut kualitas

#### 3.5.1 Keamanan dan privasi (KNF-KAM)

| ID | Kebutuhan | Status |
| --- | --- | --- |
| KNF-KAM-1 | PII laporan dienkripsi di aplikasi dan mendukung rotasi kunci (`LAPORAN_PII_KEYS`). | Ada (BE-7) |
| KNF-KAM-2 | Rate limit per IP per jam untuk POST publik: laporan kejadian 8, laporan penanganan 8, pendaftaran pelatihan 8, unggah 20, Panduan tanya 20, Panduan tak terjawab 30. Rate limit terdistribusi memakai Upstash. Bila `RATE_LIMIT_REQUIRE_UPSTASH=1` dan Upstash tidak tersedia, permintaan ditolak (fail-closed). | Ada |
| KNF-KAM-3 | Mutasi admin memeriksa origin. Cron memeriksa bearer secret. | Ada |
| KNF-KAM-4 | RPC SECURITY DEFINER yang menulis tidak dapat dieksekusi lewat Data API oleh anon atau authenticated. | Ada (G12, DATA-10) |
| KNF-KAM-5 | Inventaris attack-surface dikunci oleh uji. Setiap rute POST publik baru harus terdaftar. | Ada (`attack-surface-inventory.test.ts`) |
| KNF-KAM-6 | Pemindaian keamanan otomatis lewat Strix. | Ada (`strix.yml`) |
| KNF-KAM-7 | Kepatuhan UU PDP (dasar pemrosesan, masa simpan, hak subjek data). | **TBD** |

#### 3.5.2 Keandalan dan ketersediaan (KNF-AND)

| ID | Kebutuhan | Status |
| --- | --- | --- |
| KNF-AND-1 | Kegagalan hulu tidak pernah dilaporkan sebagai keberhasilan. FeatureCollection kosong akibat sumber gagal adalah kesalahan. | Ada |
| KNF-AND-2 | Data basi diberi tanda `stale`, dan UI membedakan segar, basi, gagal, dan kosong sah. | Ada |
| KNF-AND-3 | Fixture L0 dipakai bila L1 kosong atau hulu belum pernah sukses. | Ada |
| KNF-AND-4 | Pemantauan keterlambatan cron dan kesegaran data, termasuk Tatonas, tanpa mencetak secret dan tanpa menulis baris. | Direncanakan (P1-4, K3, D5; #158, #163) |
| KNF-AND-5 | Ketersediaan bulanan ≥ **99,5%** (henti maksimum ±3 jam 39 menit per bulan) untuk halaman publik, `GET /api/peringatan-dini`, dan POST laporan. Konsol staf ≥ 99,5% pada jam kerja WIB. Diukur oleh pemantau eksternal tiap 5 menit ke `/id` dan satu rute API publik. Henti hulu yang ditangani sesuai KNF-AND-1 tidak dihitung sebagai henti. | Ditetapkan |
| KNF-AND-6 | **RTO** (waktu pulih): aplikasi web ≤ 30 menit, lewat rollback ke deployment Vercel sebelumnya; basis data ≤ 4 jam, lewat pemulihan backup Supabase; penjadwal `pg_cron` ≤ 1 jam, dengan GitHub Actions sebagai cadangan selama itu. | Ditetapkan |
| KNF-AND-7 | **RPO** (kehilangan data maksimum): basis data operasional (laporan, kejadian, Destana, SDB, CMS) ≤ 24 jam, dari backup harian. Target berikutnya ≤ 15 menit bila PITR diaktifkan pemilik. Data overlay dan cuaca RPO tidak berlaku karena dapat dibangun ulang dari hulu. Fixture, ubin, dan migrasi RPO nol karena ada di git. | Ditetapkan |
| KNF-AND-8 | Uji pemulihan basis data ke proyek non-produksi minimal sekali per triwulan, dengan hasil dicatat di jurnal. | Ditetapkan |

#### 3.5.3 Kebergunaan dan aksesibilitas (KNF-GUN)

| ID | Kebutuhan | Status |
| --- | --- | --- |
| KNF-GUN-1 | Lantai ukuran huruf 13 px dan kontras sesuai Peudeung v2. | Ada (`type-floor.test.ts`) |
| KNF-GUN-2 | Tata letak responsif dengan acuan 390 px dan 1440 px. | Ada |
| KNF-GUN-3 | Elemen dekoratif memakai `aria-hidden`. Popup dan dialog dapat dioperasikan dengan papan ketik. | Ada sebagian (FE-16, INS-49) |
| KNF-GUN-4 | Seluruh halaman publik dan konsol staf memenuhi **WCAG 2.1 Level AA**. Kriteria 2.2 AA yang relevan ikut dipenuhi: ukuran target minimum 24×24 px (chip status sudah 44 px), fokus tidak tertutup, dan bantuan konsisten. | Ditetapkan |
| KNF-GUN-5 | Peta interaktif tidak menjadi satu-satunya jalur informasi. Setiap informasi peta punya padanan teks atau tabel: daftar kejadian, kartu PD, dan tabel `sr-only` pada grafik. | Ditetapkan |
| KNF-GUN-6 | Gerak dan animasi menghormati `prefers-reduced-motion`. Kontras teks ≥ 4,5:1, teks besar dan elemen status ≥ 3:1, pada tema terang dan gelap. | Ditetapkan |
| KNF-GUN-7 | Verifikasi aksesibilitas: axe-core di uji Playwright tanpa pelanggaran `serious` atau `critical`; uji papan ketik dan pembaca layar (NVDA di desktop, TalkBack di Android) pada setiap rilis visual besar. | Ditetapkan (otomasi direncanakan P1-1, U1, U7) |

#### 3.5.4 Pemeliharaan dan portabilitas (KNF-PEL)

| ID | Kebutuhan | Status |
| --- | --- | --- |
| KNF-PEL-1 | CI menjalankan `npm run lint`, `npm run typecheck`, dan `npm test` pada push `main` dan setiap PR. | Ada (`ci.yml`) |
| KNF-PEL-2 | CI juga menjalankan build. | Draf (#156) |
| KNF-PEL-3 | Setiap tiket punya jurnal niat-bukti dan memperbarui `STATUS.md`. | Ada (protokol) |
| KNF-PEL-4 | Node 22 dipin di `.nvmrc`, `engines`, dan CI. | Ada / Draf (#154) |

### 3.6 Kebutuhan lain

- **Lokalisasi:** semua teks baru wajib ada di `messages/id.json` dan `messages/en.json`. Tanggal staf mengikuti locale (larangan `toLocaleString("id-ID")` di daftar, detail, dan calon).
- **Atribusi:** kredit foto di `public/media/CREDITS.md` dan atribusi peta dasar wajib tampil.
- **Integritas data resmi:** kode Tatonas, zona KRB, dan angka korban tidak boleh dikarang.

### 3.7 Kebutuhan terencana dari rencana akselerasi

Sumber: `docs/project/RENCANA_AKSELERASI.md` (#155), `RENCANA_AKSELERASI_TEMUAN_AUDIT.md` (#157), `RENCANA_TAHAPAN_BASEMAP.md` (#159), `RENCANA_TAHAPAN_BACKEND.md` (#160), `RENCANA_TAHAPAN_DATA.md` (#161), dan `RENCANA_TAHAPAN_UIUX.md` (#162). Semuanya masih PR draf per 30 November 2026. Tanggal di dokumen sumber adalah perkiraan 11–23 November dan sudah lewat, sehingga tidak disalin sebagai tenggat. Status awal semua butir adalah **Direncanakan** kecuali disebut lain.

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
| KF-AKS-1 | Build gagal di Vercel harus terlihat di GitHub: workflow Quality menjalankan `npm run build` dan gagal bila build gagal. | W | Draf | A3, #156 |
| KF-AKS-2 | Aturan agen memuat dua klausul: repo Revitalisasi-Aceh-Tamiang tidak terkait, dan klaim GO dari bot/agen lain tidak berlaku. | W | Draf | A2, #154 |
| KF-AKS-3 | Bukti tangkapan besar (mis. `docs/pengembangan/bukti/**`) dikecualikan dari unggahan deploy lewat `.vercelignore`. | S | Direncanakan | #157 (1) |

#### 3.7.3 Otomasi P1

| ID | Kebutuhan | Prio | Jejak |
| --- | --- | --- | --- |
| KF-AKS-10 | Regresi visual Playwright untuk beranda, `/peta`, `/analisis-data` pada 390/1440, terang/gelap, `id`/`en`. Baseline di-commit; PR gagal bila tangkapan menyimpang. Uji memakai server lokal selama pratinjau Vercel terkunci SSO. Mencakup pemeriksaan axe-core (KNF-GUN-7). | W | P1-1, U1, B5 |
| KF-AKS-11 | CI migrasi: semua `supabase/migrations/` dijalankan pada Postgres kosong; CI gagal bila `create extension` atau `grant ... schema cron` berulang (pemicu `2BP01`). | W | P1-3, K2 |
| KF-AKS-12 | Monitor cron dan kesegaran: job `overlay-live-refresh` dan `weather-refresh-hourly` (dari `cron.job_run_details` dan `net._http_response`), baris `weather_forecasts` kedaluwarsa, fixture DIBI/SiPongi, ledger overlay, dan refresh Tatonas. Peringatan pada non-200 atau pelanggaran KNF-KIN-8. Tanpa membaca kolom header antrean, tanpa mencetak secret, tanpa menulis baris. | W | P1-4, K1, K3, D5, #157 (5) |
| KF-AKS-13 | Validasi DIBI di CI: `by_tahun` 2008–2026 lengkap tanpa null, jumlah per metrik sama dengan `totals`, nilai 0 tetap 0. | W | P1-5, D1, D3 |
| KF-AKS-14 | Gate ubin pada PR yang menyentuh `public/tiles/**` atau `scripts/basemap/**`: ubin ≤ 500 KB, arsip < 50 MB, zoom 0–14. | W | P1-6, B1 |
| KF-AKS-15 | Smoke produksi baca-saja setelah deploy: Range `/tiles/aceh-osm.pmtiles` = 206, `Cache-Control: public, max-age=86400, stale-while-revalidate=604800`, tanpa permintaan OSM publik/Carto, atribusi tampil. Smoke tidak memicu deploy. | W | P1-6, B2 |

#### 3.7.4 Otomasi P2

| ID | Kebutuhan | Prio | Jejak |
| --- | --- | --- | --- |
| KF-AKS-20 | Lint token UI: tolak hex di luar token, teks < 13 px, dan kontras status < 3:1. | S | P2, U7 |
| KF-AKS-21 | Uji kontrak auth dan RLS: API staf 401 tanpa login; `jawaban_json` tidak terbaca non-staf. Memakai fixture atau basis bayangan. | W | P2, K4 |
| KF-AKS-22 | Uji fail-closed MAGMA dan cuaca: sumber gagal menghasilkan kosong atau basi, tanpa data lama dan tanpa event rekaan. | W | P2, K5 |
| KF-AKS-23 | Validasi kode wilayah: buang awalan "Kota"/"Kabupaten" sebelum join; kode desa Kemendagri 2022; koordinat di luar Aceh diberi `coord_quality`, tidak dihapus. | W | P2, D6 |
| KF-AKS-24 | Jumlah baris `kejadian_bencana`, `profil_desa`, `marker_features` sebelum dan sesudah migrasi dibandingkan di basis bayangan. | S | P2, D7 |

#### 3.7.5 Otomasi P3 dan usulan

| ID | Kebutuhan | Prio | Jejak |
| --- | --- | --- | --- |
| KF-AKS-30 | Fixture status tiruan (AWAS, SIAGA, tertunda, kosong) hanya untuk uji visual, tanpa angka korban karangan. | O | P3 |
| KF-AKS-31 | Laporan baca-saja selisih migrasi repo vs produksi, tanpa `db push`; perbaikan `docs/vercel.md` bagian 4. | S | P3, K6 |
| KF-AKS-32 | Perbaikan marker berkoordinat salah (catatan Data: 138), hanya dari sumber terverifikasi. | S | D8 — butuh GO |
| KF-AKS-33 | Usulan setelah P1: triage build gagal (issue/komentar otomatis), Dependabot/Renovate tanpa auto-merge, templat PR tertaut Linear `INS-xx`, changelog otomatis, laporan harian pengembangan, cek tautan/Lighthouse, dan penyelarasan Node 22 pada workflow cron. | O | #155 "Usulan setelah P1" |

#### 3.7.6 Peta dasar

| ID | Kebutuhan | Prio | Status | Jejak |
| --- | --- | --- | --- | --- |
| KF-BM-1 | Re-tiling bulanan (`0 19 1 * *`, Planetiler, cek ukuran, PR draf `bm/retile-YYYY-MM`). PR pembuka harus memicu Quality, sehingga token bawaan `GITHUB_TOKEN` tidak cukup. | S | Draf, butuh GO merge | B3, #151, #157 (3) |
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

Proteksi cabang `main` (cron saat ini push langsung ke `main`, sehingga perlu allowlist bot atau pengalihan ke PR), aktivasi Bugbot, snapshot environment agen, pembersihan ±90 cabang basi, akses pratinjau Vercel ber-SSO, merge dan deploy, lokasi arsip PMTiles, tema gelap peta dasar, billing R2, kartu Linear otomasi, visual-2, dan motif budaya.

---

## 4. Verifikasi

| Metode | Cakupan |
| --- | --- |
| Uji otomatis (`node:test` + `tsx`) | `src/lib/**/*.test.ts`, `scripts/**/*.test.mjs`, termasuk matriks otorisasi, inventaris attack-surface, kontrak overlay, Juklak, Destana, dan visual |
| Naskah penerimaan analis | `docs/pengembangan/jurnal/AN-*.md`, misalnya AN-9 (produksi G2–G5) dan AN-18 (loop overlay) |
| Inspeksi UI | Setiap perubahan UI dicek di `/id/...` dan padanan `/en/...`, termasuk keadaan kosong dan gagal |
| Tinjauan kode | Wajib setelah fitur besar atau perbaikan peta, cache, Vercel, atau data (`docs/agents/skills/requesting-code-review`) |

Matriks ketertelusuran: kolom **Jejak** di §3.2 menautkan setiap KF ke tiket dan berkas. Tiket baru menambahkan ID KF/KNF ke jurnalnya.

---

## 5. Cacat terbuka terhadap kebutuhan berstatus "Ada"

Sumber: bug hunt seluruh codebase 30 November 2026. Daftar ini hanya memuat temuan yang direproduksi dengan tes gagal **dan** lolos uji silang independen (verdict NYATA). Severity sudah memakai hasil uji silang. Temuan yang dinilai SALAH atau MERAGUKAN tidak dicantumkan. Laporan lengkap berada di folder kerja `qa-bug-hunt/` (tidak masuk git).

| Kebutuhan | Cacat | Severity |
| --- | --- | --- |
| KF-ING-1, KNF-AND-1 | Cron overlay menjalankan lima hulu berurutan tanpa batas waktu total; simulasi ±140 detik melewati `maxDuration` 60 detik, sehingga layer terakhir, purge, dan revalidasi tidak berjalan (P5-06) | High |
| KNF-AND-1, KNF-AND-2 | Upsert peringatan maritim gagal setelah delete, tetapi status ditulis `ok` (P6-02); BMKG sebagian gagal menghapus gempa dan tercatat sebagai sepi sah (P5-01, Medium); galat tulis cache maritim senyap (P5-05, Low) | High |
| KF-BER-3, KNF-KIN-8 | Slot cuaca "terkini" dipilih dari jam BMKG yang diparse tanpa zona WIB, sehingga di server UTC tergeser hingga 7 jam (P6-01) | High |
| KF-LAP-7 | GC media hanya membaca 1000 laporan pertama; media yang masih dirujuk laporan lain dapat terhapus permanen (P4-05) | High |
| KF-DB-1, KF-DB-2 | Pengiriman WhatsApp Daily Brief berhenti di 50 pelanggan per hari (P7-01); pos Tatonas AMAN dilaporkan "melewati ambang" (P7-03); jendela gempa hari kalender, bukan 24 jam (P7-05, Medium); kiriman ganda pada pemanggilan tumpang-tindih (P7-02, Low) | High |
| §3.6 integritas data | `/api/stats/live` dan seed `live_stats` menyajikan "3 kejadian aktif" karangan saat sumber gagal (P7-04) | High |
| KF-PAN-1, KF-PAN-2 | Regex penyaring email berjalan sebelum pemotongan 160 karakter: body 160 KB memakan ±32 detik CPU per permintaan publik (P8-01) | High |
| KF-PAN-1 | Validator LLM meloloskan angka korban di luar jendela 3 kata atau ditulis terbilang (P8-02, Medium); konteks live server selalu "tertunda" karena URL relatif (P8-04, Medium) | Medium |
| KNF-KAM-7 | Nomor telepon/NIK dengan pemisah lolos penyaring PII dan tersimpan di `panduan_unknown` (P8-03) | Medium |
| KF-KEJ-1, KF-AUT-3 | Verifikasi laporan lintas kab lewat service client (P2-01, High); POST/PATCH kejadian dan tautan `laporan_id` lintas kab (P2-02, P2-03, P2-04, Medium); RLS tabel SIK hanya `is_staff()` | High |
| KF-DES-1, KF-DES-2 | Tugas PKD `final` dapat dikirim ulang oleh desa mana pun (P2-06, Medium); peran legacy `admin` ditolak kunci/evaluasi/final (P2-07, Low) | Medium |
| KF-KEJ-2, KF-SDB-2 | Rekap statis menjumlah ganda luka berat dan ringan dari baris berbeda, dan paket SDB mewarisinya (P3-01/P3-02); nilai null menjadi 0 di paket SDB (P3-03) | Medium |
| KF-KEJ-1, KF-DAT-1 | Tanggal/jam kejadian operasional ditampilkan dalam UTC (P2-09) | Medium |
| KF-AUT-1 | Mengundang ulang email staf yang belum konfirmasi menghapus undangan lama (P1-01) | Medium |
| KF-ING-1, KF-KEJ-7 | Calon yang sudah ditolak muncul lagi sebagai draf pada siklus cron berikutnya (P5-03) | Medium |
| BTS-4 | Pemilahan "Aceh" untuk Tatonas dan gempa BMKG memakai bbox, sehingga titik di Langkat, Sumatera Utara ikut masuk (P5-04) | Medium |
| KF-DAT-2 | Filter `/api/krb?kabupaten=Pidie` ikut menghitung Pidie Jaya; dipakai Panduan (P9-01) | Medium |
| KF-PETA-2, KF-PETA-3 | Mematikan lapisan marker terakhir mengembalikan tiga lapisan bawaan (P10-01) | Medium |
| KF-LAP-1 | Baris PII pelapor yatim tertinggal bila insert laporan gagal (P4-07) | Medium |

Rencana perbaikan kelompok KF-KEJ/KF-DES/KF-AUT: `docs/pengembangan/rencana/2026-11-30-perbaikan-p2-sik-api.md`. Kelompok lain belum punya rencana.

## 6. Isu terbuka (perlu keputusan pemilik)

1. Kebijakan PDP dan retensi laporan/PII (KNF-KAM-7, §3.4).
2. Paket backup Supabase: pastikan backup harian aktif untuk KNF-AND-7, dan putuskan apakah PITR diaktifkan.
3. Pemantau uptime eksternal untuk KNF-AND-5 belum dipilih.
4. Merge PR draf rencana akselerasi #155, #157, #159–#162. Isinya sudah tercermin di §3.7.
5. Selisih rencana dan kode: rencana U2 menyebut enam sparkline, sedangkan uji `fe-67-visual-2.test.ts` di `main` mengunci lima sparkline dan ubin Hilang kosong. Butuh keputusan UI/UX + Data sebelum KF-VIS-2 dikode.
6. DATA-4 menunggu jawaban tertulis penyedia Tatonas.
7. Kebutuhan G32 (AI Daily Brief): perlu naskah sebelum dikode.

## Riwayat revisi

| Versi | Tanggal | Perubahan |
| --- | --- | --- |
| 0.1 | 30 November 2026 | Draf pertama as-built dari kode dan STATUS.md |
| 0.3 | 30 November 2026 | Menambah §5 cacat terbuka dari bug hunt yang lolos uji silang; koreksi KF-LAP-4 (video belum dibersihkan metadatanya) |
| 0.2 | 30 November 2026 | Menetapkan target kinerja, ketersediaan (uptime, RTO, RPO), dan WCAG 2.1 AA; menambah §3.7 dari rencana akselerasi; `pg_cron` BE-78/BE-83 ditandai aktif; cron WhatsApp laporan dikeluarkan dari lingkup |
