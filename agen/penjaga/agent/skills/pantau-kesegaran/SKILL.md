---
description: Use when asked whether SIK Aceh data is fresh, when checking data freshness on demand, or when interpreting a freshness finding (overlay, cuaca, maritim, Daily Brief, fixture DIBI/SiPongi, endpoint publik).
---

# Pantau kesegaran data SIK Aceh

## Sumber kebenaran ambang

Ambang mengikuti SRS **KNF-KIN-8** dan dikodekan di `src/lib/pantau/kesegaran.ts` (penjaga mengimpor modul itu langsung, jadi angkanya tidak pernah berbeda dari aplikasi):

| Data | Dibaca dari | Basi bila | Kritis bila |
| --- | --- | --- | --- |
| 5 overlay hidup: `bmkgQuakes`, `magmaQuakes`, `magmaVolcanoes`, `sipongiHotspots`, `tatonasStations` | tabel `overlay_live_refresh` (ledger per lapisan) | `refreshed_at` lebih dari 30 menit (dua siklus `pg_cron` `*/15`), atau `ok = false` walau HTTP 200 | lebih dari 60 menit, atau baris tidak ada |
| Cuaca BMKG per kabupaten/kota (23 baris) | `weather_forecasts` | `expires_at` lewat, atau `fetched_at` lebih dari 4 jam | separuh baris atau lebih basi, atau tabel kosong |
| Prakiraan maritim (perairan + pelabuhan) | `maritime_forecast_cache` | baris terbaru lebih dari 6 jam (refresh 3 jam, TTL 6 jam, `src/lib/maritime.ts`) | lebih dari 12 jam, atau kosong |
| Daily Brief | `daily_briefs.brief_date` | belum ada brief tanggal WIB hari ini setelah 08.30 WIB (kirim 07.00, ulang 07.20 dan 07.40) | — |
| Fixture DIBI BNPB | `public/fixtures/dibi-aceh.json` → `metadata.fetched_at` di `main` | lebih dari 3 hari kerja WIB penuh | lebih dari 6 hari kerja |
| Fixture SiPongi | `public/fixtures/peringatan-sipongi.json` → `fetched_at` di `main` | lebih dari 3 hari kerja WIB penuh | lebih dari 6 hari kerja |
| Endpoint publik | `GET /id`, `GET /api/peringatan-dini` di produksi | bukan 2xx | selalu kritis |

Tepat di ambang masih segar. Stempel yang tidak bisa diurai dihitung basi, karena kesegarannya tidak bisa dibuktikan.

`maritime_warning_cache` (peringatan gelombang PDGT) **tidak** dinilai dari jumlah baris: tidak ada peringatan untuk Aceh dengan 0 baris adalah keadaan normal.

## Siapa yang menyegarkan apa

| Data | Penyegar utama | Cadangan |
| --- | --- | --- |
| Overlay hidup | `pg_cron` job `overlay-live-refresh` (`*/15`) → `POST /api/cron/overlay-live` | workflow `overlay-live-refresh.yml` (`*/15`) |
| Cuaca | `pg_cron` job `weather-refresh-hourly` (`7 * * * *`) → `/api/cron/weather` | workflow `weather-refresh.yml` (tiap 6 jam) |
| Maritim + PDGT | ikut rute overlay (dibatasi tiap 3 jam) | — |
| Daily Brief | `pg_cron` `daily-brief-daily` (`0 0 * * *` UTC = 07.00 WIB) | workflow `daily-brief.yml` |
| Fixture DIBI | workflow `dibi-refresh.yml`, Senin–Jumat 09.00 WIB, commit ke `main` | — |
| Fixture SiPongi | workflow `sipongi-refresh.yml`, Senin–Jumat 09.30 WIB, commit ke `main` | — |

Rute cron membalas **503** bila ada lapisan yang gagal. `cron.job_run_details.status = succeeded` hanya berarti SQL `net.http_post` mengantri, bukan HTTP 200. Penjaga tidak membaca skema `cron` atau `net` (butuh peran istimewa); kesegaran dinilai dari hasilnya di tabel data.

## Prosedur

1. Panggil `periksa_kesegaran`. Jangan menyimpulkan dari ingatan.
2. Untuk setiap temuan, sebut kunci, tingkat, umur data, dan ambangnya.
3. Panggil `insiden_terbuka` untuk melihat apakah temuan sudah dipegang issue. Jangan membuka issue sendiri; jadwal 15 menitan yang membukanya, supaya tidak ganda.
4. Bila pengguna minta penjelasan penyebab, lanjut ke skill `laporan-insiden` dan `sumber-eksternal`.
5. Kunci `baca:*` berarti penjaga sendiri tidak bisa membaca sumbernya (env kosong, Supabase/GitHub menolak). Itu masalah penjaga, bukan bukti data basi. Laporkan apa adanya.

## Format jawaban singkat

> **Status data per {jam} WIB:** {n} segar, {m} bermasalah.
> - 🔴 `overlay:tatonasStations` — refresh terakhir 95 menit lalu (ambang 30), `ok=false`, galat "Tatonas timeout". Dipegang #123.
> - 🟠 `cuaca` — 4 dari 23 kabupaten basi …
