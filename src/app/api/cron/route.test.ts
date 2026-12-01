import { operasi, permintaan, siapkan, urlModul } from "@/test/route";
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

// Setiap route cron wajib menolak tanpa secret yang benar dan tidak menyentuh
// basis data sebelum lolos pemeriksaan itu.
const CRON = [
  { path: "src/app/api/cron/daily-brief/route.ts", env: "DAILY_BRIEF_CRON_SECRET" },
  { path: "src/app/api/cron/laporan-media-gc/route.ts", env: "LAPORAN_CRON_SECRET" },
  { path: "src/app/api/cron/laporan-wa/route.ts", env: "LAPORAN_CRON_SECRET" },
  { path: "src/app/api/cron/overlay-live/route.ts", env: "OVERLAY_CRON_SECRET" },
  { path: "src/app/api/cron/weather/route.ts", env: "WEATHER_CRON_SECRET" },
  { path: "src/app/api/cron/weather-inovasi/route.ts", env: "WEATHER_INOVASI_CRON_SECRET" },
];

const asli = { ...process.env };
afterEach(() => {
  for (const { env } of CRON) {
    if (asli[env] === undefined) delete process.env[env];
    else process.env[env] = asli[env];
  }
});

describe("route cron", () => {
  for (const { path, env } of CRON) {
    const nama = path.replace("src/app/api/", "/api/").replace("/route.ts", "");

    it(`${nama}: 503 bila ${env} kosong`, async () => {
      delete process.env[env];
      const { POST } = await import(urlModul(path));
      siapkan();
      const res = await POST(permintaan(nama, { method: "POST", headers: { authorization: "Bearer apa-saja" } }));
      assert.equal(res.status, 503);
      assert.deepEqual(operasi(), []);
    });

    it(`${nama}: 401 tanpa bearer atau bearer salah`, async () => {
      process.env[env] = "rahasia-uji-123";
      const { POST } = await import(urlModul(path));
      for (const authorization of [undefined, "Bearer salah", "rahasia-uji-123", "Bearer rahasia-uji-1234"]) {
        siapkan();
        const headers: Record<string, string> = authorization ? { authorization } : {};
        const res = await POST(permintaan(nama, { method: "POST", headers }));
        assert.equal(res.status, 401, `authorization=${authorization}`);
        assert.deepEqual(operasi(), [], `authorization=${authorization}`);
      }
    });
  }
});
