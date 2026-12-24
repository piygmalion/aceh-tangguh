# Catatan teknis sumber data dan metodologi

Catatan pengembang yang dipindah dari halaman publik Sumber data dan Metodologi (audit desain 2026-12-18, temuan #3 dan #19, PR D3). Halaman publik kini memakai ringkasan awam di `src/lib/data-sources-awam.ts`. Kolom teknis tetap tersimpan di `src/lib/data-sources.ts`; berkas ini adalah salinan bacaan saat dipindah. Bila keduanya berbeda, `data-sources.ts` yang benar.

Tambah atau ubah sumber: perbarui entri di `data-sources.ts`, tambahkan ringkasan awam (id dan en) di `data-sources-awam.ts`, dan masukkan id-nya ke satu kelompok `KELOMPOK_SUMBER`. Tes `src/lib/salinan-publik.test.ts` gagal bila salah satu terlewat atau bila ringkasan memuat istilah pengembang.

## Metodologi (teks teknis lama)

### Aggregasi kerusakan R3P

Nilai choropleth diambil dari Compiled R3P: jumlah rumah rusak ringan, sedang, dan berat (RR+RS+RB) per kab/kota dan per desa. Untuk tingkat kab, baris desa digulung ke 23 kab/kota Aceh; seluruh kab Drive berhasil dipasangkan ke poligon GADM.

### Normalisasi nama

Sebelum pencocokan, nama desa dan kecamatan dibersihkan: awalan seperti Gp, Gampong, Desa, Kel, Meunasah, Mns, dan Dusun dihapus; singkatan lokal (MT, GLP, KR) diperluas; ejaan Acehnese diseragamkan (misalnya glumpang/glmpang, lhok→lok, oe→ue, baroh→baro, kuta/kute→kota); angka Romawi dan Arab diseragamkan; teks dalam kurung dibuang. Jika dua baris R3P bentrok pada kunci yang sama, baris dengan kerusakan lebih tinggi yang dipakai.

### Pencocokan geometri desa

Geometri desa diambil dari Geoportal Aceh (Peta_Administrasi_Desa / ADMINISTRASI_AR_DESA, 6.508 poligon). Atribut kerusakan dan nama resmi berasal dari profil_desa di repositori data-bencana-aceh. Kunci join adalah 10 digit kdepum (titik Kemendagri dihapus) = kode_desa_kelurahan BPS; feature.id ArcGIS tidak dipakai. Kode hanya dicap bila baris profil sudah punya kode itu — tidak ada kode yang diciptakan. Empat baris profil tanpa kode tetap lookup ?id= saja. Poligon resmi tanpa pasangan profil (kdepum kosong atau desa geo-only) tetap leftover tanpa kode.

### Tercile / bucket warna

Nilai positif dibagi tiga bucket (rendah / sedang / tinggi) memakai ambang tercile. Untuk kab: ambang sekitar 1.362 dan 10.795. Untuk desa: sekitar 106 dan 1.184. Bucket ini mewarnai isian poligon di peta.

### Batasan & pembaruan

Sebagian kecil nama desa tetap tidak tertaut (nama ambigu atau tanpa geometri andal). Inventaris Drive diperbarui lewat skrip build lokal; lapisan peta dilayani sebagai GeoJSON API, dengan opsi ubin vektor PMTiles untuk performa. Angka di beranda dan peta mengikuti snapshot fixture yang sedang di-deploy.

### Dashboard DIBI Aceh

Bagian beranda “Dashboard bencana Aceh” menarik agregat dari dasbor publik DIBI BNPB (https://dibi.bnpb.go.id/superset/dashboard/2/), dataset Dampak kejadian bencana. Setiap kueri menyertakan filter provinsi=Aceh dan is_bencana=true, plus kategori bencana default DIBI. Ini memakai API internal Apache Superset (bukan kanal CKAN resmi Satu Data Bencana); jika layanan DIBI gagal, aplikasi jatuh ke snapshot fixture. Estimasi kerugian rumah mengikuti satuan juta rupiah sebagaimana dilabeli di DIBI.

### Peta dasar, performa, dan Sentinel

Peta memakai MapLibre (GPU). Basemap operasional adalah vektor PMTiles milik sendiri (terang dan gelap) bila NEXT_PUBLIC_BASEMAP_PMTILES_URL terpasang. Jika URL kosong atau ubin gagal, kanvas tetap warna tema dan muncul pemberitahuan singkat; lapisan lain tetap hidup. Tidak ada ubin OSM publik dan tidak ada Carto. Satelit HD memakai Esri World Imagery. Opsi Sentinel-2 adalah mosaik tahunan Cloudless EOX (Copernicus, 10 m) — cocok sebagai latar, bukan citra “hari ini”, karena Aceh hampir selalu berawan. Adegan Sentinel-2 L2A terbaru di-query lewat STAC (Element84) sebagai denyut arsip, bukan sebagai basemap. Titik lokasi dirender sebagai GeoJSON terkluster di GPU, bukan marker HTML, agar ribuan fasilitas tetap ringan. Overlay wilayah tetap PMTiles. Rincian arsitektur: docs/basemap.md.

### Peringatan dini beranda

Strip Hazard di beranda diganti bagian Peringatan Dini: tiga kartu (cuaca, MAGMA, Sipongi) yang gagal secara independen. Cuaca merangkum /api/weather yang sudah ada (BMKG / Open-Meteo + snapshot) — hanya kondisi yang perlu perhatian (hujan lebat/ekstrem, angin kencang, petir); IRBI cuaca ekstrem tidak dipakai sebagai peringatan palsu. MAGMA mem-parse umpan publik beranda magma.esdm.go.id (daftar markersGempa), lalu magma.vsi.esdm.go.id bila perlu, kemudian memfilter Aceh (bbox ~95–98,3BT / 2–6,15LU atau teks wilayah). Jika MAGMA langsung gagal (HTTP error, WAF, timeout, atau HTML tak terbaca), kartu gempa kosong dan berlabel tertunda — snapshot fixture terakhir tidak ditampilkan sebagai kejadian terkini. Sipongi memakai GeoJSON publik peta opsroom (indoHotspot), provinsi Aceh, kepercayaan medium/tinggi saja; jika unduhan Sipongi gagal, kartu itu tetap menampilkan snapshot fixture terakhir plus label “data tertunda”. Angka gempa/hotspot tidak pernah diciptakan. Jalur hazard lama dan alias peta ?hazard= tetap ada, bukan umpan operasional hidup.

## Katalog sumber (kolom teknis)

### `dibi-aceh` — DIBI BNPB — dampak kejadian bencana Provinsi Aceh

- **Sumber:** BNPB Data Informasi Bencana Indonesia (DIBI) — Apache Superset dashboard “Data Informasi Bencana Indonesia”, dataset Dampak kejadian bencana (pdsi_staging.mv_dibi_dampak_by_kejadian). Filtered to provinsi=Aceh, is_bencana=true.
- **Lisensi:** Public DIBI dashboard — attribute Badan Nasional Penanggulangan Bencana (BNPB). Internal Superset API; schema may change without notice.
- **Tanggal / versi:** Live query + snapshot fixture 2026-08-24 (Aceh 2008–2026)
- **Format:** JSON via POST /api/v1/chart/data (dashboard_id=2, Aceh filters)
- **Dipakai untuk:** Homepage disaster dashboard — Aceh-only KPIs (events, casualties, displacement, damaged/flooded houses, housing-loss estimate) and charts by hazard type, kabupaten/kota, and year
- **Tautan:** https://dibi.bnpb.go.id/superset/dashboard/2/

### `kejadian-bencana` — Kejadian bencana

- **Sumber:** BPBA / BNPB / BMKG compiled — kejadian_bencana_aceh_lengkap.json (Drive Aceh data)
- **Lisensi:** Operational compilation — attribute BPBA, BNPB, BMKG, Badan Geologi
- **Tanggal / versi:** 2021–2026 (snapshot 2026-08-23)
- **Format:** JSON → GeoJSON markers (disasterEvents)
- **Dipakai untuk:** Data Utama — map layer Kejadian bencana (427 points). ACEH-2023-0005 (Gempa Bumi, Aceh Singkil, lat 1.91 / lon 97.83) is included with coord_quality=offshore_or_out_of_bbox and approx=true — the map does not clamp an Aceh bbox, so the epicentre stays visible if you pan south. Rekapitulasi Tahunan excluded. Integer lon/lat (if any) are flagged truncated_integer; decimals are not invented.

### `sik-aceh` — Data Kejadian BPBA — master SQLite (pengayaan)

- **Sumber:** Local master sik_aceh.db (operator path: data bencana aceh/database/master). Copied to data/sik/sik_aceh.db (gitignored). Not a public dump.
- **Lisensi:** Operational BPBA compilation — do not republish the raw SQLite
- **Tanggal / versi:** Imported on demand via python3 scripts/import-sik-aceh.py (dry-run default)
- **Format:** SQLite → kejadian_bencana payload + disasterEvents GeoJSON
- **Dipakai untuk:** Enrich the existing 427-event bencana layer and /data-bencana table. Join desa only on 10-digit kode_desa_kelurahan. New events use SIK- ids. Does not seed laporan_*, does not write polygons to Postgres, does not invent GPS.

### `fasyankes` — Fasilitas kesehatan (fasyankes terdampak)

- **Sumber:** fasilitas_kesehatan_aceh.json — Inventarisasi fasilitas kesehatan Aceh (compiled from Drive sheet)
- **Lisensi:** Internal operational dataset — attribution to data providers
- **Tanggal / versi:** 2026-08-23 (255 fasilitas / 15 kab-kota; 198 GPS + 57 approx)
- **Format:** JSON → GeoJSON markers (facHealth)
- **Dipakai untuk:** Data Utama — Fasilitas kesehatan (255 points). GPS from lokasi when present; else kab centroid (approx=true).
- **Tautan:** https://docs.google.com/spreadsheets/d/1aKKoxhsrSil2K9dq2ioIfzD5o44f8nFGBLJjJsFX3w8

### `inarisk-fasyankes` — InaRISK — puskesmas dan rumah sakit Aceh

- **Sumber:** BNPB InaRISK API (pcode 11): puskesmas dan rumah sakit. Snapshot di data/inarisk/ (scripts/import-inarisk-faskes.py).
- **Lisensi:** Public InaRISK / BNPB data — attribute BNPB InaRISK.
- **Tanggal / versi:** 2026-08-09 (310 titik baru; 98 sudah ada atau baris ganda; 7 dikarantina)
- **Format:** CSV → GeoJSON markers (facHealth, id INR-*)
- **Dipakai untuk:** Melengkapi Fasilitas kesehatan ke 23 kab/kota. Titik InaRISK tidak membawa status operasional atau tingkat kerusakan; titik FSK-* tidak diubah.
- **Tautan:** https://inarisk.bnpb.go.id/

### `fasilitas-pendidikan` — Fasilitas pendidikan (sekolah terdampak)

- **Sumber:** Google Sheet 1thAoB7jLBRuq9BWLFbuZ6u0mB6szRMF-SFCRtPwgVGM — tab Minggu 2 (Latitude/Longitude)
- **Lisensi:** Internal operational dataset — attribution to Dinas Pendidikan Aceh / data providers
- **Tanggal / versi:** 2026-08-23 (3072 sekolah; 2470 GPS + 602 approx)
- **Format:** Google Sheet / XLSX → GeoJSON markers (facEducation)
- **Dipakai untuk:** Data Utama — Fasilitas pendidikan (3072 points). Real GPS when present; else kab centroid (approx=true).
- **Tautan:** https://docs.google.com/spreadsheets/d/1thAoB7jLBRuq9BWLFbuZ6u0mB6szRMF-SFCRtPwgVGM

### `kantor-polisi` — Kantor polisi terdampak

- **Sumber:** kantor_polisi_aceh.json / Google Sheet inventarisasi kantor polisi Aceh
- **Lisensi:** Internal operational dataset — attribution to data providers
- **Tanggal / versi:** 2026-08-23 (254 kantor / 23 kab-kota)
- **Format:** JSON → GeoJSON markers (policeOffices)
- **Dipakai untuk:** Data Utama — Kantor polisi (254 points, all 23 kab/kota). Many source coordinates are integer degrees (truncated GPS). Flagged coord_quality=truncated_integer + approx=true; decimals are not invented. Re-run: node scripts/flag-truncated-coords.js
- **Tautan:** https://docs.google.com/spreadsheets/d/1uH3blx6EobzAyUzVC1UC4PcnMlRecq2EZrGYV0RVuq0

### `fasilitas-pemerintahan` — Fasilitas pemerintahan terdampak

- **Sumber:** fasilitas_pemerintahan_aceh.json — inventarisasi fasilitas pemerintahan Aceh
- **Lisensi:** Internal operational dataset — attribution to data providers
- **Tanggal / versi:** 2026-08-23 (273 titik; 7 kab saja)
- **Format:** JSON → GeoJSON markers (facGov)
- **Dipakai untuk:** Data Utama — Fasilitas pemerintahan. Coverage is incomplete: only Aceh Jaya, Aceh Tengah, Bener Meriah, Bireuen, Gayo Lues, Pidie, Pidie Jaya. Missing 16 kab/kota. Do not invent points to fill gaps — needs more source data. Integer lon/lat flagged truncated_integer (not shifted).

### `fasilitas-keagamaan` — Fasilitas keagamaan terdampak

- **Sumber:** fasilitas_ibadah_aceh.json — inventarisasi tempat ibadah terdampak
- **Lisensi:** Internal operational dataset — attribution to data providers
- **Tanggal / versi:** 2026-08-23 (313 titik; 7 kab saja)
- **Format:** JSON → GeoJSON markers (facReligious)
- **Dipakai untuk:** Data Utama — Fasilitas keagamaan. Coverage is incomplete: only Aceh Tengah, Aceh Tenggara, Bener Meriah, Bireuen, Gayo Lues, Pidie, Pidie Jaya. Missing 16 kab/kota. Do not invent points to fill gaps — needs more source data. Integer lon/lat flagged truncated_integer (not shifted).

### `infra-jalan-jembatan` — Jembatan

- **Sumber:** marker_features / public/fixtures/markers.geojson (layer infraRoadBridge). Compact jembatan.json is not in the repo — do not invent points.
- **Lisensi:** Internal operational dataset — attribution to data providers
- **Tanggal / versi:** 2026-09-06 (catalog path corrected; no invented inventory)
- **Format:** JSON → GeoJSON markers (infraRoadBridge)
- **Dipakai untuk:** Toolbar Infrastruktur — live layer infraRoadBridge. Empty until marker rows exist. Do not invent extra points.

### `laporan-kejadian` — Laporan Kejadian (partisipasi)

- **Sumber:** Homepage form → laporan_kejadian (Supabase). Public map reads approved + tampil_di_peta rows only.
- **Lisensi:** Public participation — identity withheld; attribute BPBA Pusdalops moderation
- **Tanggal / versi:** Live (no fixture seed)
- **Format:** Supabase rows → GeoJSON overlay (laporanKejadian)
- **Dipakai untuk:** Toolbar Partisipasi — live layer. Empty until a moderator sets status=approved and tampil_di_peta=true. Not stored in marker_features.

### `laporan-penanganan` — Laporan Penanganan (partisipasi)

- **Sumber:** Homepage form → laporan_penanganan (Supabase). Public map reads approved + tampil_di_peta rows only.
- **Lisensi:** Public participation — identity withheld; attribute BPBA Pusdalops moderation
- **Tanggal / versi:** Live (no fixture seed)
- **Format:** Supabase rows → GeoJSON overlay (laporanPenanganan)
- **Dipakai untuk:** Toolbar Partisipasi — live layer. Empty until a moderator sets status=approved and tampil_di_peta=true. Not stored in marker_features.

### `compiled-r3p` — PRRPKA / PRRKA — Rencana Induk Percepatan Rehabilitasi dan Rekonstruksi Pascabencana Kewenangan Aceh

- **Sumber:** Keputusan Gubernur Aceh Nomor 300.2/666/2026 tentang Rencana Induk Percepatan Rehabilitasi dan Rekonstruksi Pascabencana Kewenangan Aceh Tahun 2026–2028 (PRRPKA / PRRKA). Ringkasan angka hanya di konsol staf. Map choropleth r3pDistribution is live (kab → kecamatan → desa LOD).
- **Lisensi:** Dokumen publik Pemerintah Aceh — attribute Kepgub Aceh No. 300.2/666/2026
- **Tanggal / versi:** 2026–2028 (Kepgub 2026; fixture 2026-08-24)
- **Format:** PDF Kepgub; map r3pDistribution choropleth (enabled=true). Ringkasan angka tidak dipublikasikan.
- **Dipakai untuk:** Konsol staf membaca ringkasan PRRPKA. Bukan halaman publik. Map layer r3pDistribution is live with kab → kecamatan → desa LOD.
- **Tautan:** /docs/Kepgub_Renduk_PRRPKA_26-28.pdf

### `irbi-2025` — Indeks Risiko Bencana Indonesia (IRBI) 2025 — Aceh

- **Sumber:** BNPB — Indeks Risiko Bencana Indonesia (IRBI) Tahun 2025, Volume 04 No. 04, Januari 2026
- **Lisensi:** Public official statistics — attribute BNPB IRBI 2025
- **Tanggal / versi:** 2025 (published Jan 2026; fixture 2026-08-23)
- **Format:** JSON → kab GeoJSON choropleth + analysis API
- **Dipakai untuk:** Kabupaten IRBI choropleth (kelas risiko) and homepage Irbi 2025 analysis tab

### `krb-aceh` — Kawasan Rawan Bencana (KRB) Aceh

- **Sumber:** BNPB IRBI 2025 + InaRISK; BPBA Kajian Risiko Bencana Aceh 2016–2020 / 2021–2025; PVMBG peta KRB gunung api (Bur Ni Telong 2025, Seulawah Agam 2007, Peut Sague 2008); OpenData Aceh IRBI kab/kota 2024. Poligon resmi tetap di InaRISK/PVMBG — database ini adalah katalog administratif + kawasan bernama.
- **Lisensi:** Public official statistics and maps — attribute BNPB, BPBA, PVMBG/Badan Geologi, Pemerintah Aceh
- **Tanggal / versi:** Compiled 2026-08-31 (IRBI 2025; KRB gunung api 2007–2025)
- **Format:** Supabase krb_* tables + JSON fixture krb-aceh.json → GET /api/krb
- **Dipakai untuk:** Database KRB Aceh: 23 kab/kota × 11 jenis ancaman (kelas IRBI), kawasan bernama (gunung api, sesar, pesisir), dan katalog dokumen sumber
- **Tautan:** https://inarisk.bnpb.go.id/webgis/

### `analisis-anggaran-2026` — Analisis anggaran penanganan bencana APBA 2026

- **Sumber:** PERGUB Penjabaran APBA Nomor 4 Tahun 2026 — agregasi kegiatan penanganan bencana
- **Lisensi:** Dokumen publik Pemerintah Aceh — attribute PERGUB / APBA
- **Tanggal / versi:** 2026 (fixture 2026-08-23)
- **Format:** JSON (analisis-anggaran-2026.json)
- **Dipakai untuk:** Konsol staf — rincian anggaran penanganan bencana. Bukan halaman publik.

### `kegiatan-penanganan-2026` — Kegiatan penanganan bencana APBA 2026

- **Sumber:** PERGUB Penjabaran APBA Nomor 4 Tahun 2026
- **Lisensi:** Dokumen publik Pemerintah Aceh — attribute PERGUB / APBA
- **Tanggal / versi:** 2026 (fixture 2026-08-23)
- **Format:** JSON (kegiatan-penanganan-2026.json)
- **Dipakai untuk:** Konsol staf — tabel kegiatan penanganan bencana. Bukan halaman publik.

### `publikasi-btt` — Publikasi Tanggapi — Dataset BTT

- **Sumber:** Tanggapi Aceh — https://tanggapi.acehprov.go.id (dataset BTT analytic)
- **Lisensi:** Public analytic publications — attribute Tanggapi Aceh / Pemerintah Aceh
- **Tanggal / versi:** 2026 (fixture 2026-08-23; 9 publikasi)
- **Format:** JSON (publikasi-btt.json)
- **Dipakai untuk:** Halaman Publikasi — bagian Analisis: katalog artikel analitik BTT dengan pencarian & filter tag
- **Tautan:** https://tanggapi.acehprov.go.id

### `publikasi-kegiatan` — Publikasi Kegiatan BPBA

- **Sumber:** BPBA — https://bpba.acehprov.go.id
- **Lisensi:** Public BPBA news — attribute Badan Penanggulangan Bencana Aceh
- **Tanggal / versi:** 2025–2026 (compact fixture; full catalog 186 items when seeded)
- **Format:** JSON (publikasi-kegiatan.json) + Supabase publikasi_kegiatan
- **Dipakai untuk:** Halaman Publikasi — slideshow 15 kegiatan terbaru (bukan daftar penuh)
- **Tautan:** https://bpba.acehprov.go.id

### `titik-pengungsian` — Titik pengungsian (removed from Data Utama)

- **Sumber:** Aceh Tanggapi / Drive — Dataset_titik_pengungsian_25_Feb_2025.xlsx
- **Lisensi:** Internal operational dataset — attribution to data providers
- **Tanggal / versi:** 2025-02-25 (deprecated in UI 2026-08-23)
- **Format:** XLSX → GeoJSON (tendPoints) — no longer in primary markers.geojson / toolbar
- **Dipakai untuk:** Formerly shelter points on the map; removed from Data Utama. Kept in type union for old URL ?layers= compatibility.

### `posko-orang-hilang` — Posko & orang hilang (removed from Data Utama)

- **Sumber:** Legacy demo / operational stubs
- **Lisensi:** n/a
- **Tanggal / versi:** Deprecated in UI 2026-08-23
- **Format:** Removed from markers.geojson; keys remain in MarkerLayerKey for URL compat
- **Dipakai untuk:** Formerly in Data Utama toolbar; filtering still accepts old URL keys

### `gadm-kab` — Batas kab/kota Aceh (GADM 4.1 admin2)

- **Sumber:** GADM 4.1 — gadm41_IDN_2 (NAME_1=Aceh)
- **Lisensi:** GADM license (non-commercial redistrib. restrictions may apply; see gadm.org)
- **Tanggal / versi:** GADM 4.1
- **Format:** GeoJSON (23 features)
- **Dipakai untuk:** Kabupaten polygons for R3P choropleth and boundary overlay
- **Tautan:** https://geodata.ucdavis.edu/gadm/gadm4.1/json/gadm41_IDN_2.json.zip

### `village-borders` — Batas desa/gampong Aceh

- **Sumber:** Geoportal Aceh Peta_Administrasi_Desa (ADMINISTRASI_AR_DESA) joined to data-bencana-aceh profil_desa on 10-digit kdepum / kode_desa_kelurahan
- **Lisensi:** Geoportal Aceh provincial administrative boundaries; profil attributes from data-bencana-aceh
- **Tanggal / versi:** Geoportal layer 2026-08; profil snapshot 2026-08-23
- **Format:** GeoJSON (6508 official desa polygons)
- **Dipakai untuk:** Village-level R3P choropleth geometry
- **Tautan:** https://geoportal.acehprov.go.id/server/rest/services/Hosted/Peta_Administrasi_Desa/FeatureServer/0

### `basemap-carto` — Peta dasar Carto (tidak dipakai)

- **Sumber:** CARTO Basemaps — not requested by this app
- **Lisensi:** CARTO Basemaps Terms require a CARTO-issued API key; keyless tiles are not used
- **Tanggal / versi:** Dropped
- **Format:** Not fetched
- **Dipakai untuk:** Catalog note only. Keyless CARTO use is not permitted, so the operational basemap is the owned Aceh PMTiles archive.
- **Tautan:** https://carto.com/legal/basemap-terms/

### `basemap-openfreemap` — OpenFreeMap (tidak dipakai)

- **Sumber:** Not requested. Owned Aceh PMTiles replaces the public vector CDN.
- **Lisensi:** © OpenStreetMap contributors on the owned extract
- **Tanggal / versi:** Dropped
- **Format:** Not fetched
- **Dipakai untuk:** Catalog note only. The map does not call tiles.openfreemap.org.
- **Tautan:** https://www.openstreetmap.org/copyright

### `basemap-brand-presets` — Peta dasar PMTiles Aceh (terang / gelap / abu-abu)

- **Sumber:** Owned MapLibre GL Style v8 over an Aceh OpenMapTiles PMTiles archive (NEXT_PUBLIC_BASEMAP_PMTILES_URL)
- **Lisensi:** © OpenStreetMap contributors; SIK Aceh Peudeung tokens; glyphs self-hosted (Noto Sans, SIL OFL)
- **Tanggal / versi:** Style JSON in-repo; archive built locally and hosted on R2/CDN
- **Format:** MapLibre style JSON + PMTiles (HTTP Range)
- **Dipakai untuk:** Default /peta basemap (Sederhana, Gelap, Jalan, and the three brand presets). If the URL is unset or tiles fail, the theme canvas stays up and a short notice is shown. No public OSM raster.
- **Tautan:** https://www.openstreetmap.org/copyright

### `basemap-esri` — Citra satelit Esri World Imagery

- **Sumber:** Esri ArcGIS Online — World_Imagery
- **Lisensi:** Esri Terms of Use; attribution required
- **Tanggal / versi:** Live tiles
- **Format:** Raster XYZ
- **Dipakai untuk:** HD satellite basemap option on the map
- **Tautan:** https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9

### `basemap-sentinel` — Sentinel-2 Cloudless (Copernicus / EOX)

- **Sumber:** EOX Sentinel-2 cloudless 2024 WMTS + Element84 Earth Search STAC (sentinel-2-l2a) for Aceh freshness
- **Lisensi:** Contains modified Copernicus Sentinel data; EOX cloudless terms; STAC from AWS Earth Search
- **Tanggal / versi:** Annual mosaic 2024; L2A scenes ~5-day revisit
- **Format:** WMTS JPEG + STAC JSON
- **Dipakai untuk:** Sentinel-2 basemap option and archive heartbeat (not a daily true-color layer — Aceh is usually cloudy)
- **Tautan:** https://s2maps.eu/

### `weather-forecast` — Perkiraan cuaca 23 kab/kota

- **Sumber:** Open-Meteo API (lat/lng) + BMKG Prakiraan Cuaca Terbuka (adm4 when mapped)
- **Lisensi:** Open-Meteo CC BY 4.0; BMKG open data — attribution required
- **Tanggal / versi:** Live + snapshot fixture
- **Format:** JSON API + weather-snapshot.json
- **Dipakai untuk:** Perkiraan Cuaca page, homepage weather strip, and Peringatan Dini cuaca card — 23 kabupaten/kota in Aceh. The early-warning card only surfaces notable live conditions (heavy rain, thunderstorm, strong wind) from this same payload. Not used for maritime waters (see bmkg-maritim).
- **Tautan:** https://open-meteo.com/

### `bmkg-maritim` — BMKG Maritim — cuaca perairan dan pelabuhan Aceh

- **Sumber:** BMKG public maritime pages www.bmkg.go.id/cuaca/maritim/{KODE} and /cuaca/maritim/pelabuhan/{KODE} (forecast read from the page's Nuxt payload; maritim.bmkg.go.id/marine2026-data answers 403 Cloudflare challenge to server IPs since 11 Nov 2026). Static metadata (wilmetos geojson, port list) comes from repo fixtures. High-wave warnings (PDGT) from dataweb.bmkg.go.id/maritim/fisp/api/warning/warnings.json, falling back to the Nuxt payload of www.bmkg.go.id/peringatan-dini/gelombang-tinggi (the old /cuaca/maritim/peringatan-gelombang-tinggi URL redirects there since late Nov 2026). Aceh codes P.A.01–P.A.08, M.01, M.03.
- **Lisensi:** Official BMKG maritime forecast and PDGT bulletin — attribution required. Wave height and wind are copied from the live payload; values are never invented when the feed is stale or missing. The early-warning card uses the bulletin, not the hourly forecast slot.
- **Tanggal / versi:** Live (refresh every 3 hours, stale after 6 hours; BMKG issues ~12 UTC)
- **Format:** Forecast → GET /api/overlay/maritime/perairan and /api/overlay/maritime/pelabuhan/{kode}. Bulletin → GET /api/peringatan-dini field maritim.
- **Dipakai untuk:** Map Geospasial overlays maritimeWaters (choropleth wave_cat) and port popups; Peringatan Dini card ke-5 from the PDGT bulletin. Does not replace kabupaten/kota /api/weather. Does not write overlay_live_features.
- **Tautan:** https://www.bmkg.go.id/peringatan-dini/gelombang-tinggi

### `ruangkita-static-poi` — Ruang Kita — temuan POI statis (bukan runtime)

- **Sumber:** One-off ETL scripts/scrape-ruangkita-static.mjs reads GeoJSON/XHR URLs that ruangkita.net itself loads (pelabuhan BMKG meta, sensor InaTEWS). Production map never requests ruangkita.net.
- **Lisensi:** Discovery path only — do not copy Ruang Kita UI, Leaflet, CSS, or tiles. Forecast credit stays with BMKG.
- **Tanggal / versi:** ETL snapshot 2026-09-03
- **Format:** GeoJSON fixtures in public/fixtures/overlays/
- **Dipakai untuk:** Static overlay maritimePorts and seismicSensors after ACEH_BBOX filter. Join kode_bmkg for live BMKG port forecasts.
- **Tautan:** https://ruangkita.net/

### `inarisk-faults` — InaRISK — patahan Sumatera dan Megathrust (clip Aceh)

- **Sumber:** BNPB InaRISK Faults MapServer layers 6 (Sumatera) and 0 (Megathrust), queried with Aceh envelope and stored as GeoJSON fixtures.
- **Lisensi:** Public InaRISK / BNPB geospatial services — attribute BNPB InaRISK.
- **Tanggal / versi:** ETL snapshot 2026-09-03
- **Format:** GeoJSON fixtures → MapLibre line/fill overlays
- **Dipakai untuk:** Geospasial overlays inariskSumateraFault and inariskMegathrust.
- **Tautan:** https://inarisk.bnpb.go.id/

### `inarisk-bahaya-raster` — InaRISK — poligon bahaya kelas sedang/tinggi (clip Aceh)

- **Sumber:** BNPB InaRISK ImageServer exportImage for the Aceh envelope, polygonized to sedang/tinggi class and clipped to ACEH_BBOX. Official volcano KRB I/II/III polygons are not stored.
- **Lisensi:** Public InaRISK / BNPB — attribute BNPB InaRISK.
- **Tanggal / versi:** ETL snapshot via fetch:inarisk-bahaya
- **Format:** GeoJSON fixtures → MapLibre fill overlays
- **Dipakai untuk:** Geospasial fill overlays inariskBahaya*. Tile proxy remains for old URLs but the map does not request it.
- **Tautan:** https://inarisk.bnpb.go.id/

### `inarisk-paparan` — InaRISK — paparan risiko per kab/kota

- **Sumber:** BNPB InaRISK API wilayah-vs-risiko (pcode 11): jiwa terpapar, luas risiko, potensi kerugian fisik/ekonomi, kerusakan lingkungan per jenis bencana. Snapshot data/inarisk/agregat_risiko.csv.
- **Lisensi:** Public InaRISK / BNPB data — attribute BNPB InaRISK.
- **Tanggal / versi:** 2026-08-09 (23 kab/kota × 11 jenis bencana; COVID-19 dan multi bahaya dibuang)
- **Format:** CSV → public/fixtures/paparan-inarisk.json (scripts/build-paparan-inarisk.py)
- **Dipakai untuk:** Analisis data — blok Paparan model InaRISK di panel Ancaman × riwayat. Angka potensi model, bukan korban atau dampak kejadian. Kerugian dalam juta rupiah.
- **Tautan:** https://inarisk.bnpb.go.id/

### `geoportal-wilayah-sungai` — Geoportal Aceh — wilayah sungai (WS)

- **Sumber:** Geoportal Aceh Hosted/Wilayah_Sungai_Aceh FeatureServer layer 0 (diambil 3 September 2026), koordinat dibulatkan 5 desimal.
- **Lisensi:** Public geodata Geoportal Aceh — attribute Geoportal Aceh.
- **Tanggal / versi:** 2026-09-03 (8 wilayah sungai)
- **Format:** GeoJSON → public/fixtures/overlays/wilayah-sungai-aceh.geojson
- **Dipakai untuk:** Geospasial overlay wilayahSungai (grup Hidrologi). Konteks hidrologi, bukan zona bahaya banjir.
- **Tautan:** https://geoportal.acehprov.go.id/server/rest/services/Hosted/Wilayah_Sungai_Aceh/FeatureServer/0

### `inatews-sensors` — BMKG InaTEWS — sensor seismik Aceh

- **Sumber:** BMKG InaTEWS sensor_seismic.json (URL discovered via Ruang Kita). Filtered to ACEH_BBOX.
- **Lisensi:** Official BMKG InaTEWS station list — attribute BMKG.
- **Tanggal / versi:** ETL snapshot 2026-09-03
- **Format:** GeoJSON fixture sensor-seismic-aceh.geojson
- **Dipakai untuk:** Geospasial overlay seismicSensors (static markers).
- **Tautan:** https://inatews.bmkg.go.id/

### `magma-gempa` — MAGMA Indonesia — gempa Aceh

- **Sumber:** MAGMA Indonesia (PVMBG / Badan Geologi ESDM) — public JSON the magma.esdm.go.id client loads (`/_api/home/maps` and `/_api/earthquake/list`; the same routes on vsi.esdm.go.id/data/api/public), with the legacy homepage markersGempa variable only if a host still embeds it. Tagline: Bridging The Will of Nature to Society.
- **Lisensi:** Public official geohazard information — attribute MAGMA Indonesia / PVMBG ESDM. Numbers are copied from the live feed; events are never invented.
- **Tanggal / versi:** Live official homepage; fail-closed empty card if blocked (revalidate ~10 min)
- **Format:** Homepage public JSON list → GET /api/peringatan-dini/magma
- **Dipakai untuk:** Homepage Peringatan Dini card 2 and map overlay magmaQuakes / magmaVolcanoes — latest Aceh-relevant gempa (bbox or wilayah text). Volcano markers (Peut Sague, Seulawah Agam, Bur Ni Telong) with their level come from data.volcanoes of the same /_api/home/maps JSON. If live MAGMA is unreachable, the card is empty and marked delayed.
- **Tautan:** https://magma.esdm.go.id/

### `sipongi-hotspot` — Sipongi KLHK — hotspot Aceh (kuning/merah)

- **Sumber:** SiPongi+ Kemenhut / KLHK public map GeoJSON (opsroom indoHotspot) used by https://sipongi.gakkum.kehutanan.go.id/peta. Filtered to provinsi Aceh and confidence medium/high only.
- **Lisensi:** Public Sipongi attribution required (SIPONGI KEMENHUT). Hotspots are never invented; live fetch falls back to the last snapshot.
- **Tanggal / versi:** Live + fixture fallback (revalidate ~10 min)
- **Format:** GeoJSON via GET /api/opsroom/indoHotspot → GET /api/peringatan-dini/sipongi
- **Dipakai untuk:** Homepage Peringatan Dini card 3 and map overlay sipongiHotspots — latest 1–3 Aceh medium/high hotspots. Card links to the official Sipongi map.
- **Tautan:** https://sipongi.gakkum.kehutanan.go.id/peta

### `nasa-gibs` — NASA GIBS — citra NRT (bukan resmi)

- **Sumber:** NASA EOSDIS Global Imagery Browse Services WMTS EPSG:3857 (best). Allowlist: VIIRS_SNPP_CorrectedReflectance_TrueColor, VIIRS_SNPP_Thermal_Anomalies_375m_Night. TIME is UTC calendar day.
- **Lisensi:** NASA GIBS / EOSDIS — attribution required. Not an official BPBA warning.
- **Tanggal / versi:** Near-real-time daily tiles (default UTC yesterday)
- **Format:** WMTS JPEG/PNG → MapLibre raster on /peta (?nasa=)
- **Dipakai untuk:** Visual context on the map only. Does not create calon kejadian. Does not replace Sipongi, BMKG, or MAGMA. Cloudy tiles are not “no fire”.
- **Tautan:** https://nasa-gibs.github.io/gibs-api-docs/access-basics/

### `nasa-firms` — NASA FIRMS — hotspot NRT (bukan resmi)

- **Sumber:** FIRMS Area CSV VIIRS_SNPP_NRT clipped to ACEH_BBOX. Server-only FIRMS_MAP_KEY. GET /api/nasa-nrt/firms.
- **Lisensi:** NASA FIRMS / EOSDIS — attribution required. Unofficial NRT; confirm against Sipongi.
- **Tanggal / versi:** Live CSV (~10 min cache); unconfigured or upstream = HTTP 503
- **Format:** CSV → GeoJSON FeatureCollection
- **Dipakai untuk:** Map ?nasa=firmsHotspots visual confirmation of Sipongi. Never overlay_live_features. Never calon. Never Peringatan Dini card.
- **Tautan:** https://firms.modaps.eosdis.nasa.gov/api/

### `tatonas-monitoring` — Tatonas — pos hidrologi Aceh

- **Sumber:** Tatonas Web Monitoring public dashboard (tatonas.co.id/monitoring). Live JSON via the same dt_data XHR the dashboard uses (HMAC from the public page + /api/server-time). Filtered to Aceh bbox (95–98.3E / 2–6.15N); camera loggers omitted. Typical Aceh project: BWS Aceh.
- **Lisensi:** Vendor cloud dashboard — attribute Tatonas. Schema may change without notice. Not an official government API.
- **Tanggal / versi:** Live + stale fixture fallback (revalidate ~10 min; readings older than 15 min marked delayed)
- **Format:** JSON GET /api/dt_data → GET /api/peringatan-dini/tatonas and map overlay tatonasStations
- **Dipakai untuk:** Homepage Peringatan Dini card 4 and Geospasial overlay tatonasStations (not the Lokasi marker toolbar). Alarm tone is fail-closed: stale snapshots never display as “Aman”. Coordinates are never invented. Does not create kejadian_operasi.
- **Tautan:** https://tatonas.co.id/monitoring/

### `unsplash-media` — Media visual (Unsplash / stock)

- **Sumber:** Unsplash photos + Coverr/Pexels-style free stock video
- **Lisensi:** Unsplash License; Coverr/Pexels free stock terms
- **Tanggal / versi:** Bundled with app media assets
- **Format:** JPEG / MP4
- **Dipakai untuk:** Homepage hero, teaser, and transparency section imagery
- **Tautan:** https://unsplash.com/license
