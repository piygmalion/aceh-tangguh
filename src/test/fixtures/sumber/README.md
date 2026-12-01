# Fixture sumber data eksternal

Dipakai oleh `src/lib/sumber-eksternal.test.ts` (tes kontrak). Tiap berkas meniru
bentuk respons publik sumber aslinya, dengan nilai uji. Nilainya **bukan** data
resmi: jangan dipakai untuk tampilan atau rekap.

| Berkas | Sumber | Dibaca oleh |
| --- | --- | --- |
| `bmkg-prakiraan-cuaca.json` | api.bmkg.go.id/publik/prakiraan-cuaca | `src/lib/weather/bmkg.ts` |
| `bmkg-tews-*.json` | data.bmkg.go.id/DataMKG/TEWS | `src/lib/overlay-live.ts` (bmkgQuakes) |
| `sipongi-indohotspot.json` | opsroom.sipongidata.my.id indoHotspot | `src/lib/overlay-live.ts` (sipongiHotspots) |
| `firms-*.csv` | firms.modaps.eosdis.nasa.gov area/csv | `src/lib/nasa-nrt/firms.ts` |
| `tatonas-dt-data.json` | dashboard Tatonas dt_data (pos BWS Aceh dari `tatonas.test.ts`) | `src/lib/tatonas/client.ts` |
| `cloudflare-challenge.html` | halaman "Just a moment..." Cloudflare | semua sumber |

Buletin PDGT dan beranda MAGMA memakai sampel yang sudah ada di
`src/lib/peringatan-dini/testdata/`.

Bila sumber mengubah format, rekam respons baru dengan
`node scripts/rekam-fixture-sumber.mjs` dari jaringan yang bisa menjangkau
sumbernya (bukan kontainer cloud: BMKG menolak IP server), lalu jalankan
`npm test`. Tes yang gagal menunjukkan parser mana yang perlu disesuaikan.
