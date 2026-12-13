#!/usr/bin/env node
/**
 * Pemantau kesegaran data publik (Tahap 3, temuan 8 rencana ponytail).
 *
 * Membaca endpoint publik produksi tanpa secret dan fixture di checkout,
 * lalu menilai dengan ambang SRS KNF-KIN-8 dari src/lib/pantau/kesegaran.ts.
 * Keluar dengan kode 1 bila ada sumber basi, supaya run Actions merah dan
 * GitHub mengirim notifikasi kegagalan ke pemilik.
 *
 * Jalankan: node --import tsx scripts/pantau-kesegaran.mjs
 * Basis URL: PANTAU_BASE_URL (bawaan https://aceh-tangguh.vercel.app).
 */
import { readFileSync, appendFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { KESEGARAN_AMBANG, fixtureBasi } from "../src/lib/pantau/kesegaran.ts";

export const OVERLAY_KEYS = [
  "bmkgQuakes",
  "magmaQuakes",
  "magmaVolcanoes",
  "sipongiHotspots",
  "tatonasStations",
];

export const FIXTURES = {
  dibi: "public/fixtures/dibi-aceh.json",
  sipongi: "public/fixtures/peringatan-sipongi.json",
};

/**
 * Nilai murni. `bacaan` berisi hasil fetch yang sudah diurai:
 * - overlay[key] = { status, stale } atau { galat }
 * - cuaca = { fetchedAt } atau { galat }
 * - fixtures[nama] = { fetchedAt } atau { galat }
 * Hasil: daftar baris { sumber, basi, alasan }.
 */
export function nilaiKesegaran(bacaan, nowMs, ambang = KESEGARAN_AMBANG) {
  const baris = [];

  for (const key of OVERLAY_KEYS) {
    const r = bacaan.overlay?.[key];
    const alasan = [];
    if (!r || r.galat) alasan.push(`tidak-terjangkau${r?.galat ? `: ${r.galat}` : ""}`);
    else {
      if (r.status !== 200) alasan.push(`http-${r.status}`);
      if (r.stale === true) alasan.push("ditandai-stale");
    }
    baris.push({ sumber: `overlay/${key}`, basi: alasan.length > 0, alasan });
  }

  {
    const c = bacaan.cuaca;
    const alasan = [];
    if (!c || c.galat) alasan.push(`tidak-terjangkau${c?.galat ? `: ${c.galat}` : ""}`);
    else {
      const ms = c.fetchedAt ? Date.parse(c.fetchedAt) : Number.NaN;
      if (!Number.isFinite(ms)) alasan.push("stempel-tidak-ada");
      else if (nowMs - ms > ambang.weatherFetchedMaxMs) alasan.push("fetched-at-lewat-ambang");
    }
    baris.push({ sumber: "cuaca", basi: alasan.length > 0, alasan });
  }

  for (const nama of Object.keys(FIXTURES)) {
    const f = bacaan.fixtures?.[nama];
    if (!f || f.galat) {
      baris.push({ sumber: `fixture/${nama}`, basi: true, alasan: [`tidak-terbaca${f?.galat ? `: ${f.galat}` : ""}`] });
      continue;
    }
    const hasil = fixtureBasi(f.fetchedAt ?? null, nowMs, ambang);
    baris.push({ sumber: `fixture/${nama}`, basi: hasil.basi, alasan: hasil.alasan });
  }

  return baris;
}

export function ringkasanMarkdown(baris, nowIso) {
  const basi = baris.filter((b) => b.basi).length;
  const kepala = basi === 0
    ? `Semua ${baris.length} sumber segar (${nowIso}).`
    : `${basi} dari ${baris.length} sumber basi (${nowIso}).`;
  const tabel = [
    "| Sumber | Status | Alasan |",
    "| --- | --- | --- |",
    ...baris.map((b) => `| ${b.sumber} | ${b.basi ? "BASI" : "segar"} | ${b.alasan.join(", ") || "-"} |`),
  ];
  return [`### Pemantau kesegaran data`, "", kepala, "", ...tabel, ""].join("\n");
}

async function ambilJson(url, fetchImpl) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30_000);
  try {
    const res = await fetchImpl(url, { signal: ctrl.signal, headers: { accept: "application/json" } });
    let body = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    return { status: res.status, body };
  } finally {
    clearTimeout(timer);
  }
}

export async function kumpulkanBacaan({ base, root, fetchImpl = fetch }) {
  const bacaan = { overlay: {}, fixtures: {} };
  await Promise.all(
    OVERLAY_KEYS.map(async (key) => {
      try {
        const { status, body } = await ambilJson(`${base}/api/overlay/${key}`, fetchImpl);
        bacaan.overlay[key] = { status, stale: body?.stale === true };
      } catch (err) {
        bacaan.overlay[key] = { galat: String(err?.message ?? err) };
      }
    }),
  );
  try {
    const { status, body } = await ambilJson(`${base}/api/weather`, fetchImpl);
    bacaan.cuaca = status === 200 ? { fetchedAt: body?.metadata?.fetched_at ?? null } : { galat: `http-${status}` };
  } catch (err) {
    bacaan.cuaca = { galat: String(err?.message ?? err) };
  }
  for (const [nama, rel] of Object.entries(FIXTURES)) {
    try {
      const json = JSON.parse(readFileSync(resolve(root, rel), "utf8"));
      bacaan.fixtures[nama] = { fetchedAt: json.fetched_at ?? json.metadata?.fetched_at ?? null };
    } catch (err) {
      bacaan.fixtures[nama] = { galat: String(err?.message ?? err) };
    }
  }
  return bacaan;
}

async function main() {
  const base = (process.env.PANTAU_BASE_URL || "https://aceh-tangguh.vercel.app").replace(/\/$/, "");
  const root = resolve(import.meta.dirname, "..");
  const now = new Date();
  const bacaan = await kumpulkanBacaan({ base, root });
  const baris = nilaiKesegaran(bacaan, now.getTime());
  const md = ringkasanMarkdown(baris, now.toISOString());
  console.log(md);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  if (baris.some((b) => b.basi)) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
