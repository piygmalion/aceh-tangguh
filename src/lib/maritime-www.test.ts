import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pickCurrentSlot } from "./maritime";
import {
  localToUtcLabel,
  parseNuxtData,
  parseWwwMaritimePage,
  wwwMaritimeUrl,
} from "./maritime-www";

/**
 * Bentuk payload `__NUXT_DATA__` halaman www.bmkg.go.id/cuaca/maritim/P.A.06 (1 Des 2026),
 * diringkas: akar ShallowReactive, kunci data acak, prakiraan per hari berisi slot per jam
 * dalam waktu lokal (WIB).
 */
function samplePage(): string {
  const flat: unknown[] = [
    ["ShallowReactive", 1], // 0 root
    { data: 2, state: 30, serverRendered: 31 }, // 1
    ["ShallowReactive", 3], // 2
    { $fdaftar: 4, $f1qwzf8qlpf8e8: 5 }, // 3
    [], // 4
    { code: 6, name: 7, issued: 8, time_zone: 9, forecast: 10 }, // 5
    "P.A.06", // 6
    "Perairan Aceh Barat Daya - Simeulue", // 7
    "2026-11-30T19:00:00", // 8
    "WIB", // 9
    [11, 12], // 10 days
    [13, 14], // 11 day 1
    [15], // 12 day 2
    {
      local_datetime: 16,
      weather: 17,
      temp_avg: 18,
      wind_from: 19,
      wind_speed: 20,
      wave_cat: 21,
      wave_height: 22,
      visibility: 23,
    }, // 13
    { local_datetime: 24, weather: 17, wave_cat: 21, wave_height: 22, wind_speed: 20 }, // 14
    { local_datetime: 25, weather: 17, wave_cat: 26, wave_height: 27 }, // 15
    "2026-12-01T18:00:00", // 16
    "Hujan Petir", // 17
    28, // 18
    "Barat", // 19
    3, // 20
    "Rendah", // 21
    1.2, // 22
    null, // 23
    "2026-12-01T19:00:00", // 24
    "2026-12-02T07:00:00", // 25
    "Sedang", // 26
    1.6, // 27
    0, 0, // 28-29 (tidak dipakai)
    {}, // 30
    true, // 31
  ];
  const json = JSON.stringify(flat);
  return `<html><body><div id="__nuxt"></div><script type="application/json" data-nuxt-data="nuxt-app" data-ssr="true" id="__NUXT_DATA__">${json}</script></body></html>`;
}

describe("prakiraan maritim dari www.bmkg.go.id", () => {
  it("membangun URL halaman publik dan menolak kode aneh", () => {
    assert.equal(wwwMaritimeUrl("perairan", "P.A.06"), "https://www.bmkg.go.id/cuaca/maritim/P.A.06");
    assert.equal(
      wwwMaritimeUrl("pelabuhan", "xa001"),
      "https://www.bmkg.go.id/cuaca/maritim/pelabuhan/XA001",
    );
    assert.throws(() => wwwMaritimeUrl("perairan", "../../admin"));
  });

  it("mengubah waktu lokal WIB/WITA/WIT ke label UTC", () => {
    assert.equal(localToUtcLabel("2026-12-01T18:00:00", "WIB"), "2026-12-01 11:00 UTC");
    assert.equal(localToUtcLabel("2026-12-01T03:00:00", "WIB"), "2026-11-30 20:00 UTC");
    assert.equal(localToUtcLabel("2026-12-01T09:00:00", "WIT"), "2026-12-01 00:00 UTC");
    assert.equal(localToUtcLabel(null, "WIB"), null);
  });

  it("membaca payload Nuxt dan memetakan ke MaritimeForecast", () => {
    const forecast = parseWwwMaritimePage(samplePage(), "P.A.06");
    assert.ok(forecast);
    assert.equal(forecast.code, "P.A.06");
    assert.equal(forecast.name, "Perairan Aceh Barat Daya - Simeulue");
    assert.equal(forecast.issued, "2026-11-30 12:00 UTC");
    assert.equal(forecast.valid_from, "2026-12-01 11:00 UTC");
    assert.equal(forecast.valid_to, "2026-12-02 00:00 UTC");
    assert.equal(forecast.forecast_day1?.length, 2);
    assert.equal(forecast["forecast_day2-4"]?.length, 1);
    assert.deepEqual(forecast.forecast_day1?.[0], {
      time: "2026-12-01 11:00 UTC",
      weather: "Hujan Petir",
      temp_avg: 28,
      rh_avg: undefined,
      wind_from: "Barat",
      wind_speed: 3,
      wind_gust: undefined,
      visibility: undefined,
      tides: undefined,
      wave_cat: "Rendah",
      wave_height: 1.2,
      current_to: undefined,
      current_speed: undefined,
    });
    const slot = pickCurrentSlot(forecast, Date.parse("2026-12-01T11:30:00Z"));
    assert.equal(slot?.wave_cat, "Rendah");
  });

  it("mengembalikan null bila kode lain, payload hilang, atau rusak", () => {
    assert.equal(parseWwwMaritimePage(samplePage(), "P.A.01"), null);
    assert.equal(parseWwwMaritimePage("<html>Just a moment...</html>", "P.A.06"), null);
    assert.equal(
      parseWwwMaritimePage('<script id="__NUXT_DATA__">{rusak</script>', "P.A.06"),
      null,
    );
    assert.equal(parseNuxtData("<html></html>"), null);
  });
});
