import test from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import {
  OVERLAY_KEYS,
  kumpulkanBacaan,
  nilaiKesegaran,
  ringkasanMarkdown,
} from "./pantau-kesegaran.mjs";
import { OVERLAY_LIVE_REFRESH_KEYS } from "../src/lib/overlay-live.ts";

// Rabu 16 Desember 2026, 03:00 UTC (10:00 WIB).
const NOW = Date.parse("2026-12-16T03:00:00Z");

function bacaanSegar() {
  const overlay = Object.fromEntries(OVERLAY_KEYS.map((k) => [k, { status: 200, stale: false }]));
  return {
    overlay,
    cuaca: { fetchedAt: "2026-12-16T02:00:00Z" },
    fixtures: {
      dibi: { fetchedAt: "2026-12-15T10:00:00Z" },
      sipongi: { fetchedAt: "2026-12-15T10:00:00Z" },
    },
  };
}

test("daftar overlay sama dengan kunci live di overlay-live.ts", () => {
  assert.deepEqual([...OVERLAY_KEYS].sort(), [...OVERLAY_LIVE_REFRESH_KEYS].sort());
});

test("semua segar: tidak ada baris basi", () => {
  const baris = nilaiKesegaran(bacaanSegar(), NOW);
  assert.equal(baris.length, OVERLAY_KEYS.length + 3);
  assert.equal(baris.filter((b) => b.basi).length, 0);
});

test("overlay 503 atau stale ditandai basi", () => {
  const b = bacaanSegar();
  b.overlay.bmkgQuakes = { status: 503, stale: false };
  b.overlay.tatonasStations = { status: 200, stale: true };
  const baris = nilaiKesegaran(b, NOW);
  const bmkg = baris.find((x) => x.sumber === "overlay/bmkgQuakes");
  const tatonas = baris.find((x) => x.sumber === "overlay/tatonasStations");
  assert.deepEqual(bmkg.alasan, ["http-503"]);
  assert.deepEqual(tatonas.alasan, ["ditandai-stale"]);
});

test("endpoint tak terjangkau dihitung basi, bukan diam", () => {
  const b = bacaanSegar();
  b.overlay.magmaQuakes = { galat: "fetch failed" };
  b.cuaca = { galat: "http-500" };
  const baris = nilaiKesegaran(b, NOW);
  assert.equal(baris.find((x) => x.sumber === "overlay/magmaQuakes").basi, true);
  assert.equal(baris.find((x) => x.sumber === "cuaca").basi, true);
});

test("cuaca lebih dari 4 jam atau tanpa stempel basi", () => {
  const b = bacaanSegar();
  b.cuaca = { fetchedAt: "2026-12-15T22:00:00Z" };
  assert.deepEqual(nilaiKesegaran(b, NOW).find((x) => x.sumber === "cuaca").alasan, ["fetched-at-lewat-ambang"]);
  b.cuaca = { fetchedAt: null };
  assert.deepEqual(nilaiKesegaran(b, NOW).find((x) => x.sumber === "cuaca").alasan, ["stempel-tidak-ada"]);
});

test("fixture lebih dari 3 hari kerja basi; akhir pekan tidak dihitung", () => {
  const b = bacaanSegar();
  // Jumat 11 Des -> Rabu 16 Des: Senin + Selasa = 2 hari kerja, masih segar.
  b.fixtures.dibi = { fetchedAt: "2026-12-11T10:00:00Z" };
  // Rabu 9 Des -> Rabu 16 Des: Kam, Jum, Sen, Sel = 4 hari kerja, basi.
  b.fixtures.sipongi = { fetchedAt: "2026-12-09T10:00:00Z" };
  const baris = nilaiKesegaran(b, NOW);
  assert.equal(baris.find((x) => x.sumber === "fixture/dibi").basi, false);
  assert.equal(baris.find((x) => x.sumber === "fixture/sipongi").basi, true);
});

test("ringkasan menyebut jumlah basi dan tabel", () => {
  const b = bacaanSegar();
  b.overlay.bmkgQuakes = { status: 503, stale: false };
  const md = ringkasanMarkdown(nilaiKesegaran(b, NOW), "2026-12-16T03:00:00.000Z");
  assert.match(md, /1 dari 8 sumber basi/);
  assert.match(md, /\| overlay\/bmkgQuakes \| BASI \| http-503 \|/);
});

test("kumpulkanBacaan memakai fetch dan membaca fixture repo", async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    if (url.endsWith("/api/weather")) {
      return { status: 200, json: async () => ({ metadata: { fetched_at: "2026-12-16T02:00:00Z" } }) };
    }
    if (url.endsWith("/tatonasStations")) return { status: 503, json: async () => ({ error: "x" }) };
    return { status: 200, json: async () => ({ type: "FeatureCollection", features: [] }) };
  };
  const bacaan = await kumpulkanBacaan({ base: "https://contoh.test", root: resolve(import.meta.dirname, ".."), fetchImpl });
  assert.equal(calls.length, OVERLAY_KEYS.length + 1);
  assert.equal(bacaan.overlay.tatonasStations.status, 503);
  assert.equal(bacaan.cuaca.fetchedAt, "2026-12-16T02:00:00Z");
  assert.equal(typeof bacaan.fixtures.dibi.fetchedAt, "string");
  assert.equal(typeof bacaan.fixtures.sipongi.fetchedAt, "string");
});
