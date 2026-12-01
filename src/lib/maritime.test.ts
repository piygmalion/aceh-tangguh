import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  isMaritimeCacheStale,
  outlookPeakWaveCat,
  pickCurrentSlot,
  shouldRefreshForecast,
  waveCatFill,
} from "./maritime";
import { inariskExportImageUrl, webMercatorTileBbox } from "./inarisk-tiles";

describe("BE-16 maritime cache read vs cron write", () => {
  it("marks stale only when expires_at is in the past", () => {
    const now = Date.parse("2026-09-05T07:00:00Z");
    assert.equal(isMaritimeCacheStale(null, now), false);
    assert.equal(isMaritimeCacheStale("2026-09-05T08:00:00.000Z", now), false);
    assert.equal(isMaritimeCacheStale("2026-09-05T06:00:00.000Z", now), true);
  });

  it("GET load path does not persist; cron refresh does", () => {
    const src = readFileSync(join(process.cwd(), "src/lib/maritime.ts"), "utf8");
    const loadFn = src.slice(
      src.indexOf("export async function loadMaritimeForecast"),
      src.indexOf("export async function refreshMaritimeForecasts"),
    );
    assert.match(loadFn, /readCachedForecast/);
    assert.equal(loadFn.includes("persistForecast"), false);
    assert.equal(loadFn.includes("fetchForecast("), false);
    const refreshFn = src.slice(src.indexOf("export async function refreshMaritimeForecasts"));
    assert.match(refreshFn, /persistForecast/);
    assert.match(refreshFn, /fetchForecast\(/);
    const perairan = readFileSync(
      join(process.cwd(), "src/app/api/overlay/maritime/perairan/route.ts"),
      "utf8",
    );
    const pelabuhan = readFileSync(
      join(process.cwd(), "src/app/api/overlay/maritime/pelabuhan/[kode]/route.ts"),
      "utf8",
    );
    assert.equal(perairan.includes("refreshMaritimeForecasts"), false);
    assert.equal(pelabuhan.includes("refreshMaritimeForecasts"), false);
    assert.equal(perairan.includes("persistForecast"), false);
    assert.equal(pelabuhan.includes("persistForecast"), false);
  });
});

describe("maritime slot picker", () => {
  it("picks the first upcoming hour and maps wave colors", () => {
    const slot = pickCurrentSlot(
      {
        code: "P.A.05",
        forecast_day1: [
          { time: "2099-01-01 00:00 UTC", wave_cat: "Tinggi", wave_height: 3 },
        ],
      },
      Date.parse("2026-09-03T00:00:00Z"),
    );
    assert.equal(slot?.wave_cat, "Tinggi");
    assert.equal(waveCatFill("Tinggi"), "#FF7722");
    assert.equal(waveCatFill(null), "#2F6B66");
    assert.equal(
      outlookPeakWaveCat([
        { wave_cat: "Sedang" },
        { wave_cat: "Tinggi" },
        { wave_cat: "Rendah" },
      ]),
      "Tinggi",
    );
  });
});

describe("DATA-11 dump upsert_marker_features", () => {
  it("migrasi baru memuat tubuh dump, bukan tebakan kosong", () => {
    const sql = readFileSync(
      join(process.cwd(), "supabase/migrations/20260905035000_upsert_marker_features_body.sql"),
      "utf8",
    );
    assert.match(sql, /upsert_marker_features\(rows jsonb\)/);
    assert.match(sql, /jsonb_array_elements/);
    assert.match(sql, /marker_features/);
    assert.match(sql, /Jangan apply/);
    assert.doesNotMatch(sql, /20260920_revoke/);
  });
});

describe("InaRISK tile bbox", () => {
  it("builds an exportImage URL for gempa tiles", () => {
    const [xmin, ymin, xmax, ymax] = webMercatorTileBbox(7, 80, 52);
    assert.equal(xmin < xmax, true);
    assert.equal(ymin < ymax, true);
    const url = inariskExportImageUrl("inariskBahayaGempa", 7, 80, 52);
    assert.match(url ?? "", /layer_bahaya_gempabumi\/ImageServer\/exportImage/);
    assert.match(url ?? "", /bboxSR=3857/);
  });
});

describe("summarizeMaritimeFailures", () => {
  it("meringkas banyak 403 per kode menjadi satu baris", async () => {
    const { summarizeMaritimeFailures } = await import("./maritime");
    const failures = [
      "pelabuhan/XA001: BMKG maritim pelabuhan/XA001 403",
      "pelabuhan/XA007: BMKG maritim pelabuhan/XA007 403",
      "perairan/P.A.06: BMKG maritim perairan/P.A.06 403",
      "perairan/M.01: BMKG maritim unreadable",
    ];
    const line = summarizeMaritimeFailures(failures, 30);
    assert.equal(line.includes("\n"), false);
    assert.match(line, /^\[maritime-refresh\] 4\/30 kode gagal; 3x BMKG maritim <kode> 403; 1x BMKG maritim unreadable/);
    assert.match(line, /contoh: pelabuhan\/XA001, pelabuhan\/XA007, perairan\/P\.A\.06$/);
  });
});

describe("jeda refresh prakiraan maritim", () => {
  it("mengambil ulang hanya bila cache kosong atau berumur 3 jam lebih", () => {
    const now = Date.parse("2026-12-01T12:00:00Z");
    assert.equal(shouldRefreshForecast(null, now), true);
    assert.equal(shouldRefreshForecast("bukan-tanggal", now), true);
    assert.equal(shouldRefreshForecast("2026-12-01T10:00:00Z", now), false);
    assert.equal(shouldRefreshForecast("2026-12-01T09:00:00Z", now), true);
  });
});
