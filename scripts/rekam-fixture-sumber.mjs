#!/usr/bin/env node
// Merekam respons nyata sumber eksternal ke src/test/fixtures/sumber/rekaman/
// (diabaikan git). `npm test` lalu memeriksa bahwa parser masih bisa membaca
// rekaman itu (lihat "rekaman nyata" di src/lib/sumber-eksternal.test.ts).
//
// Jalankan dari jaringan yang bisa menjangkau sumbernya, misalnya laptop:
//   node scripts/rekam-fixture-sumber.mjs
// Kontainer cloud dan IP server sering dijawab 403 oleh Cloudflare BMKG.

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const keluar = path.resolve(here, "../src/test/fixtures/sumber/rekaman");
mkdirSync(keluar, { recursive: true });

const UA = "AcehTangguh/0.1 (+https://github.com/piygmalion/aceh-tangguh; rekam fixture)";
const sipongi = new URLSearchParams({ wilayah: "IN", filterperiode: "0", late: "24", provinsi: "1", kabkota: "" });
for (const s of ["NASA-MODIS", "NASA-SNPP", "NASA-NOAA20", "LPN-MODIS", "LPN-NPP", "LPN-NOAA20"]) sipongi.append("satelit[]", s);
for (const c of ["medium", "high"]) sipongi.append("confidence[]", c);

const SUMBER = [
  ["bmkg-prakiraan-cuaca.json", "https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=11.01.01.2001"],
  ["bmkg-tews-autogempa.json", "https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json"],
  ["bmkg-tews-gempaterkini.json", "https://data.bmkg.go.id/DataMKG/TEWS/gempaterkini.json"],
  ["bmkg-tews-gempadirasakan.json", "https://data.bmkg.go.id/DataMKG/TEWS/gempadirasakan.json"],
  ["sipongi-indohotspot.json", `https://opsroom.sipongidata.my.id/api/opsroom/indoHotspot?${sipongi}`, { Referer: "https://sipongi.gakkum.kehutanan.go.id/peta", Origin: "https://sipongi.gakkum.kehutanan.go.id" }],
  ["pdgt-nasional.html", "https://www.bmkg.go.id/cuaca/maritim/peringatan-gelombang-tinggi"],
];
if (process.env.FIRMS_MAP_KEY) {
  SUMBER.push(["firms-viirs-snpp.csv", `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(process.env.FIRMS_MAP_KEY)}/VIIRS_SNPP_NRT/95,2,98.3,6.15/1`]);
}

let gagal = 0;
for (const [nama, url, ekstra] of SUMBER) {
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA, ...(ekstra ?? {}) }, signal: AbortSignal.timeout(30_000) });
    const teks = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}${res.headers.get("cf-mitigated") ? " (Cloudflare challenge)" : ""}`);
    writeFileSync(path.join(keluar, nama), teks);
    console.log(`ok     ${nama} (${teks.length} byte)`);
  } catch (err) {
    gagal += 1;
    console.log(`gagal  ${nama}: ${err instanceof Error ? err.message : err}`);
  }
}
console.log(`\nTersimpan di ${path.relative(process.cwd(), keluar)}. Lanjutkan dengan: npm test`);
process.exitCode = gagal === SUMBER.length ? 1 : 0;
