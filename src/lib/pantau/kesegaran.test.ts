import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  KESEGARAN_STATUS,
  KESEGARAN_AMBANG,
  ambangKesegaran,
  bacaanHttpCron,
  bacaanJobRun,
  dibiFixtureBasi,
  fixtureBasi,
  hariKerjaLewat,
  overlayLedgerBasi,
  weatherForecastBasi,
} from "./kesegaran";

const T0 = Date.parse("2026-11-10T00:00:00.000Z");

describe("ambang kesegaran SRS KNF-KIN-8", () => {
  it("sama dengan SRS dan bisa diganti tanpa mengubah status", () => {
    assert.equal(KESEGARAN_AMBANG.status, "ditetapkan SRS KNF-KIN-8");
    assert.equal(KESEGARAN_STATUS, "ditetapkan SRS KNF-KIN-8");
    assert.equal(KESEGARAN_AMBANG.weatherFetchedMaxMs, 4 * 60 * 60 * 1000);
    assert.equal(KESEGARAN_AMBANG.overlayRefreshMaxMs, 30 * 60 * 1000);
    assert.equal(KESEGARAN_AMBANG.fixtureHariKerjaMax, 3);
    const diganti = ambangKesegaran({ weatherFetchedMaxMs: 60_000 });
    assert.equal(diganti.weatherFetchedMaxMs, 60_000);
    assert.equal(diganti.overlayRefreshMaxMs, KESEGARAN_AMBANG.overlayRefreshMaxMs);
    assert.equal(diganti.status, "ditetapkan SRS KNF-KIN-8");
  });
});

describe("cuaca weather_forecasts", () => {
  const fresh = {
    expiresAt: new Date(T0 + 60_000).toISOString(),
    fetchedAt: new Date(T0 - 60_000).toISOString(),
  };

  it("segar tepat di ambang fetched_at 4 jam dan tepat saat expires_at sama dengan sekarang", () => {
    const tepat = weatherForecastBasi(
      {
        expiresAt: new Date(T0).toISOString(),
        fetchedAt: new Date(T0 - KESEGARAN_AMBANG.weatherFetchedMaxMs).toISOString(),
      },
      T0,
    );
    assert.equal(tepat.basi, false);
    assert.deepEqual(tepat.alasan, []);
  });

  it("basi satu milidetik setelah ambang fetched_at", () => {
    const lewat = weatherForecastBasi(
      {
        ...fresh,
        fetchedAt: new Date(T0 - KESEGARAN_AMBANG.weatherFetchedMaxMs - 1).toISOString(),
      },
      T0,
    );
    assert.equal(lewat.basi, true);
    assert.ok(lewat.alasan.includes("fetched-at-lewat-ambang"));
  });

  it("basi bila expires_at sudah lewat walau fetched_at masih di dalam ambang", () => {
    const lewat = weatherForecastBasi(
      {
        expiresAt: new Date(T0 - 1).toISOString(),
        fetchedAt: new Date(T0 - 60_000).toISOString(),
      },
      T0,
    );
    assert.equal(lewat.basi, true);
    assert.ok(lewat.alasan.includes("expires-at-lewat"));
  });

  it("menghormati ambang yang diganti", () => {
    const hasil = weatherForecastBasi(
      {
        expiresAt: new Date(T0 + 60_000).toISOString(),
        fetchedAt: new Date(T0 - 60_001).toISOString(),
      },
      T0,
      ambangKesegaran({ weatherFetchedMaxMs: 60_000 }),
    );
    assert.equal(hasil.basi, true);
  });
});

describe("ledger overlay", () => {
  const layersOk = [
    { key: "bmkgQuakes", ok: true },
    { key: "tatonasStations", ok: true },
  ];

  it("segar tepat di 30 menit bila semua lapisan ok", () => {
    const hasil = overlayLedgerBasi(
      {
        refreshedAt: new Date(T0 - KESEGARAN_AMBANG.overlayRefreshMaxMs).toISOString(),
        httpStatus: 200,
        layers: layersOk,
      },
      T0,
    );
    assert.equal(hasil.basi, false);
  });

  it("basi satu milidetik setelah 30 menit", () => {
    const hasil = overlayLedgerBasi(
      {
        refreshedAt: new Date(T0 - KESEGARAN_AMBANG.overlayRefreshMaxMs - 1).toISOString(),
        httpStatus: 200,
        layers: layersOk,
      },
      T0,
    );
    assert.equal(hasil.basi, true);
    assert.ok(hasil.alasan.includes("refresh-lewat-ambang"));
  });

  it("basi bila lapisan gagal walau HTTP 200 dan refresh baru saja", () => {
    const hasil = overlayLedgerBasi(
      {
        refreshedAt: new Date(T0).toISOString(),
        httpStatus: 200,
        layers: [
          { key: "bmkgQuakes", ok: true },
          { key: "tatonasStations", ok: false },
        ],
      },
      T0,
    );
    assert.equal(hasil.basi, true);
    assert.ok(hasil.alasan.includes("lapisan-tidak-ok"));
    assert.ok(hasil.alasan.includes("http-200-lapisan-gagal"));
  });
});

describe("fixture DIBI dan SiPongi (hari kerja WIB)", () => {
  // Jumat 6 November 2026, 09.00 WIB.
  const jumat = "2026-11-06T02:00:00.000Z";

  it("menghitung hari kerja penuh, tanpa Sabtu, Minggu, dan hari pengambilan", () => {
    const ambil = Date.parse(jumat);
    assert.equal(hariKerjaLewat(ambil, Date.parse("2026-11-09T05:00:00.000Z")), 0); // Senin
    assert.equal(hariKerjaLewat(ambil, Date.parse("2026-11-11T05:00:00.000Z")), 2); // Rabu
    assert.equal(hariKerjaLewat(ambil, Date.parse("2026-11-12T05:00:00.000Z")), 3); // Kamis
    // Senin 00.30 WIB masih Minggu 17.30 UTC: batas hari mengikuti WIB.
    assert.equal(hariKerjaLewat(Date.parse("2026-11-08T17:30:00.000Z"), Date.parse("2026-11-10T05:00:00.000Z")), 0);
  });

  it("segar tepat di 3 hari kerja dan basi di hari kerja keempat", () => {
    assert.equal(fixtureBasi(jumat, Date.parse("2026-11-12T16:59:59.000Z")).basi, false); // Kamis 23.59 WIB
    const hasil = fixtureBasi(jumat, Date.parse("2026-11-13T17:00:00.000Z")); // Sabtu 00.00 WIB, Jumat penuh lewat
    assert.equal(hasil.basi, true);
    assert.deepEqual(hasil.alasan, ["fetched-at-lewat-ambang"]);
  });

  it("akhir pekan tidak membuat fixture basi", () => {
    // Diambil Kamis, dibaca Selasa berikutnya: Jumat + Senin = 2 hari kerja.
    assert.equal(fixtureBasi("2026-11-05T02:00:00.000Z", Date.parse("2026-11-10T05:00:00.000Z")).basi, false);
  });

  it("basi bila fetched_at tidak ada; dibiFixtureBasi tetap tersedia", () => {
    assert.equal(fixtureBasi(null, T0).basi, true);
    assert.equal(dibiFixtureBasi(null, T0).basi, true);
  });
});

describe("bacaan cron baca-saja", () => {
  it("HTTP 200 sehat dan 503, timeout, atau status kosong gagal", () => {
    assert.equal(bacaanHttpCron({ statusCode: 200, timedOut: false }).gagal, false);
    assert.equal(bacaanHttpCron({ statusCode: 503, timedOut: false }).gagal, true);
    assert.equal(bacaanHttpCron({ statusCode: 200, timedOut: true }).gagal, true);
    assert.equal(bacaanHttpCron({ statusCode: null, timedOut: false }).gagal, true);
  });

  it("job run hanya sehat bila status succeeded", () => {
    assert.equal(bacaanJobRun({ status: "succeeded" }).gagal, false);
    assert.equal(bacaanJobRun({ status: "failed" }).gagal, true);
    assert.equal(bacaanJobRun({ status: null }).gagal, true);
  });
});
