import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import type { Feature, Point } from "geojson";
import { dedupeFeaturesById, resolveOverlayLiveRead, tolakHasilKosongMencurigakan } from "./overlay-live";
import { parseFirmsCsv } from "./nasa-nrt/firms";
import { escapeLike } from "./profil-desa-server";
import { isInariskRasterKey, inariskServiceName } from "./inarisk-tiles";
import { summarizeWeatherWarning } from "./peringatan-dini/weather-summary";
import type { WeatherApiResponse } from "./weather-types";

const ROOT = process.cwd();
const titik = (id: string): Feature<Point> => ({
  type: "Feature",
  id,
  geometry: { type: "Point", coordinates: [95, 5] },
  properties: {},
});

describe("Fase 3.3: data kosong bukan data segar", () => {
  it("ledger kosong yang melewati TTL ditandai basi (B6)", () => {
    const now = Date.parse("2026-12-01T00:00:00Z");
    const lama = resolveOverlayLiveRead([], now, { ok: true, feature_count: 0, refreshed_at: "2026-11-01T00:00:00Z" });
    assert.equal(lama.body.stale, true);
    const baru = resolveOverlayLiveRead([], now, { ok: true, feature_count: 0, refreshed_at: "2026-11-30T23:30:00Z" });
    assert.equal("stale" in baru.body, false);
  });

  it("badan FIRMS yang bukan CSV ditolak (C6)", () => {
    assert.throws(() => parseFirmsCsv("<html><body>maintenance</body></html>", "2026-12-01T00:00:00Z"));
    assert.throws(() => parseFirmsCsv('{"message":"limit"}\n{}', "2026-12-01T00:00:00Z"));
    const ok = parseFirmsCsv("latitude,longitude,acq_date\n5.1,95.5,2026-12-01\n", "2026-12-01T00:00:00Z");
    assert.equal(ok.metadata.status, "ok");
    assert.equal(ok.features.length, 1);
  });

  it("gunung api dan pos Tatonas kosong dianggap gagal, bukan perintah hapus (B-P5-05)", () => {
    assert.throws(() => tolakHasilKosongMencurigakan("magmaVolcanoes", []));
    assert.throws(() => tolakHasilKosongMencurigakan("tatonasStations", []));
    assert.doesNotThrow(() => tolakHasilKosongMencurigakan("bmkgQuakes", []));
    assert.doesNotThrow(() => tolakHasilKosongMencurigakan("magmaVolcanoes", [titik("a")]));
  });

  it("id titik ganda dibuang sebelum upsert (B-P5-07)", () => {
    assert.deepEqual(dedupeFeaturesById([titik("a"), titik("b"), titik("a")]).map((f) => f.id), ["a", "b"]);
  });

  it("parameter profil desa dicocokkan apa adanya (C7)", () => {
    assert.equal(escapeLike("%"), "\\%");
    assert.equal(escapeLike("Kuta_Alam"), "Kuta\\_Alam");
  });

  it("kunci tile inaRISK dari prototipe ditolak (B-P5-03)", () => {
    assert.equal(isInariskRasterKey("toString"), false);
    assert.equal(isInariskRasterKey("constructor"), false);
    assert.equal(isInariskRasterKey("inariskBahayaGempa"), true);
    assert.equal(inariskServiceName("toString" as never), null);
  });

  it("galat simpan cache maritim tidak lagi diabaikan (B-P5-06)", () => {
    const src = readFileSync(join(ROOT, "src/lib/maritime.ts"), "utf8");
    assert.match(src, /if \(error\) throw new Error\(`simpan cache gagal/);
  });

  it("hitungan Destana publik memakai count database (B-P2-05)", () => {
    const src = readFileSync(join(ROOT, "src/app/api/sik/public/route.ts"), "utf8");
    assert.match(src, /count: "exact", head: true/);
  });

  it("kode BMKG 17 (petir) memunculkan peringatan petir (B-P5-04)", () => {
    const kab = {
      kabupaten_kota: "Banda Aceh",
      source: "bmkg",
      current: { weather_code: 3, weather_desc_id: "Berawan", weather_desc_en: "Cloudy", precipitation_mm: 0, wind_speed_kmh: 5 },
      hourly: [{ datetime_local: "2026-12-01 13:00:00", weather_code: 17, precipitation_mm: 0, temperature_c: 30 }],
      daily: [],
    };
    const card = summarizeWeatherWarning({
      metadata: { providers: ["bmkg"], fetched_at: "2026-12-01T00:00:00Z", source: "live" },
      kabupaten_kota: [kab],
    } as unknown as WeatherApiResponse);
    assert.match(card.highlights[0]?.kondisi ?? "", /Petir/);
  });
});
