/**
 * Gerbang cakupan tes untuk src/lib. Membaca laporan lcov dari
 * `npm run test:cakupan` dan gagal bila:
 * - cakupan baris total di bawah BATAS_TOTAL, atau
 * - ada berkas src/lib berisi logika yang tidak dimuat satu tes pun
 *   (berkas seperti ini tidak masuk hitungan total, jadi harus dicek terpisah).
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const BATAS_TOTAL = 85;

/** Berkas yang boleh tidak dimuat tes: hanya tipe, atau hanya berjalan di peramban. */
export const BOLEH_TANPA_TES = new Set([
  "src/lib/anggaran-types.ts",
  "src/lib/kejadian-types.ts",
  "src/lib/panduan/llm/types.ts",
  "src/lib/panduan/types.ts",
  "src/lib/sik/db-tables.ts",
  "src/lib/supabase/index.ts",
  "src/lib/supabase/json.ts",
  "src/lib/supabase/types.ts",
  "src/lib/weather-types.ts",
  // Peramban saja (maplibre / @supabase/ssr browser).
  "src/lib/pmtiles-protocol.ts",
  "src/lib/supabase/client.ts",
  "src/lib/supabase/ssr-browser.ts",
]);

/** @param {string} lcov */
export function bacaLcov(lcov) {
  /** @type {Map<string, { lf: number, lh: number }>} */
  const berkas = new Map();
  for (const blok of lcov.split("end_of_record")) {
    const sf = blok.match(/^SF:(.+)$/m)?.[1]?.trim();
    if (!sf) continue;
    const lf = Number(blok.match(/^LF:(\d+)$/m)?.[1] ?? 0);
    const lh = Number(blok.match(/^LH:(\d+)$/m)?.[1] ?? 0);
    berkas.set(sf.startsWith("/") ? relative(ROOT, sf) : sf, { lf, lh });
  }
  return berkas;
}

/** @param {string} dir @returns {string[]} */
function daftarTs(dir) {
  const out = [];
  for (const nama of readdirSync(dir)) {
    const p = join(dir, nama);
    if (statSync(p).isDirectory()) out.push(...daftarTs(p));
    else if (nama.endsWith(".ts") && !nama.endsWith(".test.ts") && !nama.endsWith(".d.ts")) out.push(relative(ROOT, p));
  }
  return out;
}

/**
 * @param {Map<string, { lf: number, lh: number }>} berkas
 * @param {string[]} semua
 */
export function periksaCakupan(berkas, semua, batas = BATAS_TOTAL) {
  let lf = 0;
  let lh = 0;
  for (const v of berkas.values()) {
    lf += v.lf;
    lh += v.lh;
  }
  const total = lf ? (lh / lf) * 100 : 0;
  const tanpaTes = semua.filter((f) => !berkas.has(f) && !BOLEH_TANPA_TES.has(f)).sort();
  const galat = [];
  if (total < batas) galat.push(`Cakupan baris src/lib ${total.toFixed(2)}% di bawah ${batas}%.`);
  if (tanpaTes.length) {
    galat.push(
      `Berkas tanpa tes (tambahkan tes, atau daftarkan di BOLEH_TANPA_TES bila hanya tipe/peramban):\n  ${tanpaTes.join("\n  ")}`,
    );
  }
  return { total, tanpaTes, galat };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const lcovPath = process.argv[2] ?? join(ROOT, "coverage", "lcov.info");
  const berkas = bacaLcov(readFileSync(lcovPath, "utf8"));
  const { total, galat } = periksaCakupan(berkas, daftarTs(join(ROOT, "src", "lib")));
  console.log(`Cakupan baris src/lib: ${total.toFixed(2)}% (batas ${BATAS_TOTAL}%), ${berkas.size} berkas dimuat tes.`);
  if (galat.length) {
    console.error(galat.join("\n"));
    process.exitCode = 1;
  }
}
