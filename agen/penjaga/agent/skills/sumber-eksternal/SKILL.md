---
description: Use when a specific external data source (BMKG gempa/cuaca/maritim/PDGT, MAGMA, SiPongi, Tatonas, DIBI BNPB, NASA FIRMS, Open-Meteo) is stale, failing, or returning a changed format, to find its upstream URL, code location, and known failure modes.
---

# Runbook sumber eksternal

Semua URL di bawah boleh diuji dengan `cek_url` (dari Vercel `sin1`, sama dengan aplikasi). Path kode relatif ke akar repo `aceh-tangguh`. Tes kontrak semua sumber ada di `src/lib/sumber-eksternal.test.ts` dengan fixture `src/test/fixtures/sumber/`.

Prinsip repo: **sumber gagal, tantangan Cloudflare, atau format berubah harus dilaporkan gagal, bukan kosong.** Kalau aplikasi menampilkan kosong padahal hulu gagal, itu bug tersendiri yang perlu dilaporkan.

## BMKG gempa (TEWS) — overlay `bmkgQuakes`

- Hulu: `https://data.bmkg.go.id/DataMKG/TEWS/gempaterkini.json`, `gempadirasakan.json`, `autogempa.json`.
- Kode: `src/lib/overlay-live.ts` (fetch + saring Aceh), rute `src/app/api/cron/overlay-live/route.ts`.
- Pola dikenal: JSON valid tapi tanpa gempa di Aceh adalah normal (0 fitur, `ok=true`). Lapisan ini termasuk `LAPISAN_TIDAK_PERNAH_KOSONG`: daftar gempa nasional kosong total dicurigai gagal.

## BMKG cuaca — `weather_forecasts`

- Hulu: `https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=<kode adm4>` per kabupaten/kota (registri `public/fixtures/kab-weather-registry.json`). Cadangan Open-Meteo `https://api.open-meteo.com/v1/forecast`.
- Kode: `src/lib/weather/bmkg.ts`, `src/lib/weather/open-meteo.ts`, `src/app/api/weather/refresh/route.ts`, `src/app/api/cron/weather/route.ts`.
- Penyegar: `pg_cron` `weather-refresh-hourly` (menit ke-7 tiap jam) dan cadangan `weather-refresh.yml`.
- Pola dikenal: sebagian kabupaten basi biasanya karena satu kode `adm4` ditolak BMKG; semua basi biasanya karena job cron berhenti atau secret cron tidak cocok (cek migrasi `*_cron_secret_btrim.sql`).

## BMKG maritim — `maritime_forecast_cache`

- Hulu yang dipakai: halaman publik `https://www.bmkg.go.id/cuaca/maritim/<kode>` dan `https://www.bmkg.go.id/cuaca/maritim/pelabuhan/<kode>` (data di `__NUXT_DATA__`, jam WIB). Contoh: `https://www.bmkg.go.id/cuaca/maritim/P.A.06`.
- Kode: `src/lib/maritime.ts`, `src/lib/peringatan-dini/maritim.ts`, `src/lib/peringatan-dini/maritim-parse.ts`.
- **Pola dikenal (sejak 11 Nov 2026):** seluruh `maritim.bmkg.go.id` membalas `403` dengan `cf-mitigated: challenge` ke IP server. Ini tantangan Cloudflare, bukan masalah header atau kunci. **Jangan menyarankan bypass.** Solusi yang berlaku (PR #180) membaca halaman `www.bmkg.go.id`. Bila `www` juga mulai menantang, laporkan sebagai kritis dan sarankan pemilik menghubungi BMKG (kontak.maritim@bmkg.go.id) untuk akses server atau API resmi.
- Refresh dibatasi tiap 3 jam, TTL 6 jam.

## BMKG peringatan gelombang tinggi (PDGT) — `maritime_warning_cache`

- Hulu: `https://dataweb.bmkg.go.id/maritim/fisp/api/warning/warnings.json` (utama), halaman `https://www.bmkg.go.id/peringatan-dini/gelombang-tinggi` (cadangan).
- Tidak ada peringatan untuk wilayah Aceh dengan 0 baris = **normal**. Jangan dibuka sebagai insiden.

## MAGMA ESDM — `magmaVolcanoes`, `magmaQuakes`

- Hulu: `https://magma.esdm.go.id/_api/home/maps` (gunung api, `data.volcanoes`), `https://magma.esdm.go.id/_api/earthquake/list`.
- Kode: `src/lib/peringatan-dini/magma-live.ts`, `magma-parse.ts`, `magma.ts`.
- Pola dikenal: MAGMA adalah aplikasi Next.js; bentuk `_api` bisa berubah saat mereka deploy. 403 dari MAGMA pernah terjadi; bedakan dengan `cf-mitigated`.

## SiPongi — `sipongiHotspots` dan fixture `peringatan-sipongi.json`

- Hulu: `https://opsroom.sipongidata.my.id/api/opsroom/indoHotspot?...` (hanya `confidence` medium/high), referer `https://sipongi.gakkum.kehutanan.go.id/peta`.
- Kode: `scripts/refresh-peringatan.mjs` (fixture, workflow `sipongi-refresh.yml` hari kerja 09.30 WIB), `src/lib/peringatan-dini/sipongi.ts`.
- Pola dikenal: musim hujan sering 0 titik di Aceh; `empty: true` dengan `points: []` adalah sah. Fixture basi berarti workflow tidak commit: cek langkah validasi di workflow.

## Tatonas (pos duga air) — `tatonasStations`

- Hulu: `https://tatonas.co.id/api/dt_data?p=002&fp=all_plant&fl=all_logger`, referer `https://tatonas.co.id/monitoring/`.
- Kode: `src/lib/tatonas/client.ts`, `parse.ts`, `service.ts`.
- Pola dikenal: hulu lambat dan sering timeout; batas per lapisan di rute overlay 40 detik (`OVERLAY_LAYER_DEADLINE_MS`). Bacaan per pos punya batas basi sendiri (`TATONAS_STALE_MS`). **Jangan menebak kode perangkat.**

## DIBI BNPB — fixture `dibi-aceh.json`

- Hulu: Superset `https://dibi.bnpb.go.id/superset/dashboard/2/`.
- Kode: `scripts/fetch-dibi-aceh.mjs`, `scripts/dibi-refresh-streak.mjs`; workflow `dibi-refresh.yml` hari kerja 09.00 WIB. Status beruntun di `.github/dibi-refresh-state.json` (`consecutiveScheduledFailures`, `lastRejectReason`).
- Pola dikenal: cache chart Superset bisa menahan data lama; workflow punya input manual `force` untuk melewati cache. Sarankan pemilik menjalankan manual dengan `force: true`. **Jangan menjumlahkan atau mengarang angka DIBI.**

## NASA FIRMS (konteks satelit, bukan overlay hidup)

- Hulu: `https://firms.modaps.eosdis.nasa.gov/api/...` dengan `FIRMS_MAP_KEY` (jangan pernah dicetak).
- Kode: `src/app/api/nasa-nrt/firms/route.ts`. Respons non-CSV harus dianggap gagal.

## Hal yang selalu di luar lingkup

- Cron laporan WhatsApp (`laporan-wa.yml`, `LAPORAN_WA_URL`).
- POST ke sistem nasional BNPB.
