import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { LAPISAN_OVERLAY, nilaiSnapshot, tanggalWib, type Snapshot } from "../agent/lib/evaluasi";

// Rabu 2 Desember 2026, 10:00 WIB (03:00 UTC).
const NOW = Date.parse("2026-12-02T03:00:00Z");
const menitLalu = (m: number) => new Date(NOW - m * 60_000).toISOString();
const jamLagi = (j: number) => new Date(NOW + j * 3_600_000).toISOString();

function sehat(): Snapshot {
  return {
    nowMs: NOW,
    overlay: LAPISAN_OVERLAY.map((layer_key) => ({
      layer_key,
      refreshed_at: menitLalu(10),
      ok: true,
      feature_count: 3,
      error: null,
    })),
    cuaca: ["Banda Aceh", "Aceh Besar", "Pidie", "Bireuen"].map((kabupaten_kota) => ({
      kabupaten_kota,
      fetched_at: menitLalu(30),
      expires_at: jamLagi(1),
    })),
    maritim: [{ kode: "P.A.06", fetched_at: menitLalu(120) }],
    dailyBrief: [{ brief_date: "2026-12-02", created_at: menitLalu(180) }],
    fixtureDibi: { fetchedAt: "2026-12-01T02:05:00Z" },
    fixtureSipongi: { fetchedAt: "2026-12-01T02:35:00Z" },
    endpoint: [
      { path: "/id", status: 200 },
      { path: "/api/peringatan-dini", status: 200 },
    ],
  };
}

const kunci = (s: Snapshot) => nilaiSnapshot(s).temuan.map((t) => `${t.kunci}:${t.tingkat}`);

describe("nilaiSnapshot", () => {
  it("semua segar → tidak ada temuan", () => {
    const hasil = nilaiSnapshot(sehat());
    assert.deepEqual(hasil.temuan, []);
    assert.equal(hasil.segar.length, 5 + 1 + 1 + 1 + 2 + 2);
  });

  it("overlay 31 menit = peringatan, 61 menit = kritis, ok=false = temuan walau baru", () => {
    const s = sehat();
    const overlay = s.overlay as Exclude<Snapshot["overlay"], { gagal: string }>;
    overlay[0]!.refreshed_at = menitLalu(31);
    overlay[1]!.refreshed_at = menitLalu(61);
    overlay[2]!.ok = false;
    overlay[2]!.error = "MAGMA 403";
    assert.deepEqual(kunci(s), [
      "overlay:bmkgQuakes:peringatan",
      "overlay:magmaQuakes:kritis",
      "overlay:magmaVolcanoes:peringatan",
    ]);
  });

  it("tepat 30 menit masih segar", () => {
    const s = sehat();
    (s.overlay as { refreshed_at: string | null }[])[0]!.refreshed_at = menitLalu(30);
    assert.deepEqual(kunci(s), []);
  });

  it("lapisan overlay tanpa baris = kritis", () => {
    const s = sehat();
    s.overlay = (s.overlay as { layer_key: string }[]).filter((b) => b.layer_key !== "tatonasStations") as Snapshot["overlay"];
    assert.deepEqual(kunci(s), ["overlay:tatonasStations:kritis"]);
  });

  it("cuaca: sebagian basi = peringatan, separuh basi = kritis, kosong = kritis", () => {
    const s = sehat();
    const cuaca = s.cuaca as { expires_at: string | null; fetched_at: string | null }[];
    cuaca[0]!.expires_at = menitLalu(1);
    assert.deepEqual(kunci(s), ["cuaca:peringatan"]);
    cuaca[1]!.fetched_at = menitLalu(5 * 60);
    assert.deepEqual(kunci(s), ["cuaca:kritis"]);
    s.cuaca = [];
    assert.deepEqual(kunci(s), ["cuaca:kritis"]);
  });

  it("maritim: 7 jam = peringatan, 13 jam = kritis", () => {
    const s = sehat();
    s.maritim = [{ kode: "P.A.06", fetched_at: menitLalu(7 * 60) }];
    assert.deepEqual(kunci(s), ["maritim:peringatan"]);
    s.maritim = [{ kode: "P.A.06", fetched_at: menitLalu(13 * 60) }];
    assert.deepEqual(kunci(s), ["maritim:kritis"]);
  });

  it("Daily Brief: belum ada setelah 08:30 WIB = peringatan, sebelum 08:30 tidak dinilai", () => {
    const s = sehat();
    s.dailyBrief = [{ brief_date: "2026-12-01", created_at: null }];
    assert.deepEqual(kunci(s), ["daily-brief:peringatan"]);
    s.nowMs = Date.parse("2026-12-02T01:00:00Z"); // 08:00 WIB
    assert.equal(nilaiSnapshot(s).temuan.some((t) => t.kunci === "daily-brief"), false);
  });

  it("fixture DIBI: >3 hari kerja = peringatan, >6 = kritis, stempel rusak = kritis", () => {
    const s = sehat();
    s.fixtureDibi = { fetchedAt: "2026-11-25T02:00:00Z" }; // Rabu lalu → Kam, Jum, Sen, Sel = 4
    assert.deepEqual(kunci(s), ["fixture:dibi:peringatan"]);
    s.fixtureDibi = { fetchedAt: "2026-11-20T02:00:00Z" };
    assert.deepEqual(kunci(s), ["fixture:dibi:kritis"]);
    s.fixtureDibi = { fetchedAt: "bukan tanggal" };
    assert.deepEqual(kunci(s), ["fixture:dibi:kritis"]);
  });

  it("endpoint non-2xx atau tak terjangkau = kritis", () => {
    const s = sehat();
    s.endpoint = [
      { path: "/id", status: 200 },
      { path: "/api/peringatan-dini", status: 503 },
    ];
    assert.deepEqual(kunci(s), ["endpoint:/api/peringatan-dini:kritis"]);
    s.endpoint = [{ path: "/id", status: null, galat: "timeout" }];
    assert.deepEqual(kunci(s), ["endpoint:/id:kritis"]);
  });

  it("gagal baca dilaporkan sebagai baca:* peringatan, bukan data basi", () => {
    const s = sehat();
    s.overlay = { gagal: "Supabase overlay_live_refresh HTTP 401" };
    assert.deepEqual(kunci(s), ["baca:overlay:peringatan"]);
  });

  it("tanggalWib memakai kalender WIB", () => {
    assert.equal(tanggalWib(Date.parse("2026-12-01T17:30:00Z")), "2026-12-02");
  });
});
