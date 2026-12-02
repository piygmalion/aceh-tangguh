/**
 * Regresi tujuh cacat SRS §5.1 (v0.4): P5-06, P7-04, P8-01, P5-04, P9-01.
 * P5-03 ada di overlay-calon.test.ts, P4-06 di laporan/strip-video-meta.test.ts.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { filterKrb, type KrbPayload } from "./krb";
import {
  OVERLAY_LIVE_REFRESH_KEYS,
  refreshAllOverlayLive,
  type OverlayLiveRefreshResult,
} from "./overlay-live";
import { sanitizeUnknownQuery } from "./panduan/unknown";
import { isAcehRelevant, isInsideAcehBbox, isInsideAcehWilayah } from "./peringatan-dini/aceh";
import { LIVE_STATS_FALLBACK } from "./preview/fallbacks";
import { isAcehTatonasStation } from "./tatonas/aceh";

describe("P5-06 cron overlay: lapisan serentak dengan batas waktu", () => {
  const ok = (key: OverlayLiveRefreshResult["key"]): OverlayLiveRefreshResult => ({
    key,
    ok: true,
    count: 1,
    expires_at: null,
  });

  it("satu hulu macet tidak menahan lapisan lain maupun purge", async () => {
    let purgeDipanggil = false;
    const mulai = Date.now();
    const hasil = await refreshAllOverlayLive(Date.now(), {
      deadlineMs: 50,
      refresh: (key) =>
        key === "magmaQuakes" ? new Promise<OverlayLiveRefreshResult>(() => {}) : Promise.resolve(ok(key)),
      purge: async () => {
        purgeDipanggil = true;
        return 3;
      },
    });
    assert.ok(Date.now() - mulai < 1000);
    assert.equal(hasil.layers.length, OVERLAY_LIVE_REFRESH_KEYS.length);
    assert.deepEqual(
      hasil.layers.map((l) => l.key),
      [...OVERLAY_LIVE_REFRESH_KEYS],
    );
    const macet = hasil.layers.find((l) => l.key === "magmaQuakes");
    assert.equal(macet?.ok, false);
    assert.match(macet?.error ?? "", /timeout/);
    assert.equal(hasil.layers.filter((l) => l.ok).length, OVERLAY_LIVE_REFRESH_KEYS.length - 1);
    assert.equal(purgeDipanggil, true);
    assert.equal(hasil.purged, 3);
  });

  it("lapisan berjalan bersamaan, bukan berurutan", async () => {
    let aktif = 0;
    let puncak = 0;
    await refreshAllOverlayLive(Date.now(), {
      deadlineMs: 1000,
      refresh: async (key) => {
        aktif += 1;
        puncak = Math.max(puncak, aktif);
        await new Promise((r) => setTimeout(r, 20));
        aktif -= 1;
        return ok(key);
      },
      purge: async () => 0,
    });
    assert.equal(puncak, OVERLAY_LIVE_REFRESH_KEYS.length);
  });

  it("lapisan yang melempar galat dan purge yang gagal tidak menggagalkan siklus", async () => {
    const hasil = await refreshAllOverlayLive(Date.now(), {
      deadlineMs: 1000,
      refresh: async (key) => {
        if (key === "sipongiHotspots") throw new Error("Sipongi 500");
        return ok(key);
      },
      purge: async () => {
        throw new Error("rpc gagal");
      },
    });
    const gagal = hasil.layers.find((l) => l.key === "sipongiHotspots");
    assert.equal(gagal?.ok, false);
    assert.equal(gagal?.error, "Sipongi 500");
    assert.equal(hasil.purged, null);
  });
});

describe("P7-04 /api/stats/live tidak mengarang angka", () => {
  it("fallback tidak berisi jumlah kejadian atau laporan", () => {
    assert.equal(LIVE_STATS_FALLBACK.activeIncidents, null);
    assert.equal(LIVE_STATS_FALLBACK.reportsLast24h, null);
  });

  it("Tanggapi menganggap respons fallback sebagai data tidak tersedia", () => {
    const src = readFileSync(path.join(process.cwd(), "src/lib/panduan/context.ts"), "utf8");
    assert.match(src, /data\.source === "fallback"/);
  });
});

describe("P8-01 sanitizeUnknownQuery membatasi teks sebelum regex", () => {
  it("body sangat panjang diproses cepat dan tetap 160 karakter", () => {
    const panjang = "1 ".repeat(500_000) + "x".repeat(1_000_000);
    const mulai = performance.now();
    const hasil = sanitizeUnknownQuery(panjang);
    const lama = performance.now() - mulai;
    assert.ok(hasil.length <= 160);
    assert.ok(lama < 200, `butuh ${lama.toFixed(0)} ms`);
  });

  it("token yang terpotong di batas tidak lolos sebagian", () => {
    const awal = "a".repeat(990) + " ";
    const hasil = sanitizeUnknownQuery(`${awal}081234567890123 sisa`);
    assert.doesNotMatch(hasil, /0812/);
  });

  it("redaksi kontak di awal teks panjang tetap berjalan", () => {
    const hasil = sanitizeUnknownQuery(`hubungi 0812-3456-7890 ${"banjir ".repeat(10_000)}`);
    assert.match(hasil, /^hubungi \[tel\] banjir/);
  });
});

describe("P5-04 pemilahan Aceh tidak meloloskan Sumatera Utara", () => {
  const sumut = {
    "Besitang, Langkat": [98.18, 4.03],
    "Tangkahan, Langkat": [98.07, 3.68],
    "Bahorok, Langkat": [98.13, 3.52],
    "Salak, Pakpak Bharat": [98.25, 2.6],
  } as const;
  const aceh = {
    "Kuala Simpang, Aceh Tamiang": [98.06, 4.28],
    "Kutacane, Aceh Tenggara": [97.79, 3.49],
    "Blangkejeren, Gayo Lues": [97.35, 3.99],
    Subulussalam: [98.0, 2.68],
    Singkil: [97.78, 2.28],
    "Banda Aceh": [95.32, 5.55],
    "laut barat Simeulue": [95.8, 2.5],
    "Selat Malaka utara Tamiang": [98.2, 4.6],
  } as const;

  for (const [nama, [lon, lat]] of Object.entries(sumut)) {
    it(`${nama} di dalam bbox tetapi bukan Aceh`, () => {
      assert.equal(isInsideAcehBbox(lon, lat), true);
      assert.equal(isInsideAcehWilayah(lon, lat), false);
      assert.equal(isAcehRelevant({ lon, lat, texts: ["8 km BaratLaut LANGKAT-SUMUT"] }), false);
      assert.equal(isAcehTatonasStation({ lat, lng: lon, project: "Pos Sungai" }), false);
    });
  }
  for (const [nama, [lon, lat]] of Object.entries(aceh)) {
    it(`${nama} tetap Aceh`, () => {
      assert.equal(isInsideAcehWilayah(lon, lat), true);
    });
  }

  it("titik tengah setiap kab/kota Aceh lolos", () => {
    const fc = JSON.parse(
      readFileSync(path.join(process.cwd(), "public/fixtures/boundaries-aceh-kab.geojson"), "utf8"),
    ) as { features: Array<{ properties: { name: string }; geometry: { coordinates: number[][][][] } }> };
    // Titik tengah kotak batas setiap kab: kasar, tetapi selalu jauh dari perbatasan Sumut.
    for (const f of fc.features) {
      const ring = f.geometry.coordinates.flat(2) as unknown as number[][];
      const lons = ring.map((p) => p[0]);
      const lats = ring.map((p) => p[1]);
      const lon = (Math.min(...lons) + Math.max(...lons)) / 2;
      const lat = (Math.min(...lats) + Math.max(...lats)) / 2;
      assert.equal(isInsideAcehWilayah(lon, lat), true, f.properties.name);
    }
  });
});

describe("P9-01 filter KRB mencocokkan nama kabupaten utuh", () => {
  const fixture = JSON.parse(
    readFileSync(path.join(process.cwd(), "public/fixtures/krb-aceh.json"), "utf8"),
  ) as KrbPayload;

  it("Pidie tidak ikut menghitung Pidie Jaya", () => {
    const pidie = filterKrb(fixture, { kabupaten: "Pidie" });
    assert.ok(pidie.wilayah.length > 0);
    assert.ok(pidie.wilayah.every((row) => row.kabupaten === "Pidie"));
    assert.deepEqual(
      pidie.kabupaten.map((row) => row.kabupaten),
      ["Pidie"],
    );
    for (const row of pidie.kawasan) {
      assert.ok((row.kabupaten ?? []).includes("Pidie"));
    }
  });

  it("awalan Kabupaten/Kab./Kota dan huruf besar tetap cocok", () => {
    for (const q of ["Kabupaten Pidie", "kab. pidie", "PIDIE", " Kab Pidie "]) {
      assert.deepEqual(
        filterKrb(fixture, { kabupaten: q }).kabupaten.map((row) => row.kabupaten),
        ["Pidie"],
        q,
      );
    }
    assert.deepEqual(
      filterKrb(fixture, { kabupaten: "Kota Banda Aceh" }).kabupaten.map((row) => row.kabupaten),
      ["Banda Aceh"],
    );
  });

  it("Aceh Barat tidak ikut menghitung Aceh Barat Daya", () => {
    const hasil = filterKrb(fixture, { kabupaten: "Aceh Barat" });
    assert.ok(hasil.wilayah.every((row) => row.kabupaten === "Aceh Barat"));
  });
});
