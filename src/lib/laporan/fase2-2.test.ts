import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { penangananSubmitSchema, tanggalSchema } from "./schemas";
import { isProductionPiiConfigured } from "./crypto";

const ROOT = process.cwd();

const PENANGANAN_DASAR = {
  jenis_bencana: "banjir",
  tipe_laporan: "bantuan_diterima",
  tanggal_penanganan: "2026-11-30",
  lokasi: { latitude: 5.55, longitude: 95.32, kabupaten_kota: "Banda Aceh" },
  pelapor: { nama: "Warga", nik: "1171012345678901", telepon: "081234567890" },
  deskripsi_penanganan: "x".repeat(60),
};

describe("Fase 2.2: persetujuan dan data pribadi", () => {
  it("laporan penanganan tanpa persetujuan ditolak (B9)", () => {
    assert.equal(penangananSubmitSchema.safeParse(PENANGANAN_DASAR).success, false);
    assert.equal(penangananSubmitSchema.safeParse({ ...PENANGANAN_DASAR, consent: true }).success, true);
  });

  it("tanggal harus tanggal kalender sungguhan dan tidak jauh di masa depan", () => {
    assert.equal(tanggalSchema.safeParse("2026-11-30").success, true);
    assert.equal(tanggalSchema.safeParse("2026-02-31").success, false);
    assert.equal(tanggalSchema.safeParse("2026-13-01").success, false);
    assert.equal(tanggalSchema.safeParse("2999-01-01").success, false);
    assert.equal(tanggalSchema.safeParse("1900-01-01").success, false);
  });

  it("jam penanganan harus HH:MM", () => {
    const ok = penangananSubmitSchema.safeParse({ ...PENANGANAN_DASAR, consent: true, jam_penanganan: "14:30" });
    const salah = penangananSubmitSchema.safeParse({ ...PENANGANAN_DASAR, consent: true, jam_penanganan: "25:99" });
    assert.equal(ok.success, true);
    assert.equal(salah.success, false);
  });

  it("salt PII kosong dianggap belum diatur (B-P4-04)", () => {
    const simpanKey = process.env.LAPORAN_PII_KEY;
    const simpanSalt = process.env.LAPORAN_PII_SALT;
    try {
      process.env.LAPORAN_PII_KEY = "a".repeat(64);
      process.env.LAPORAN_PII_SALT = "";
      assert.equal(isProductionPiiConfigured(), false);
      process.env.LAPORAN_PII_SALT = "   ";
      assert.equal(isProductionPiiConfigured(), false);
      process.env.LAPORAN_PII_SALT = "salt-produksi-acak";
      assert.equal(isProductionPiiConfigured(), true);
    } finally {
      if (simpanKey === undefined) delete process.env.LAPORAN_PII_KEY;
      else process.env.LAPORAN_PII_KEY = simpanKey;
      if (simpanSalt === undefined) delete process.env.LAPORAN_PII_SALT;
      else process.env.LAPORAN_PII_SALT = simpanSalt;
    }
  });

  it("pelapor dan laporan disimpan lewat satu RPC transaksional (B10)", () => {
    const service = readFileSync(join(ROOT, "src/lib/laporan/service.ts"), "utf8");
    assert.equal(service.includes('from("laporan_pelapor").insert'), false);
    assert.equal(service.includes('from("laporan_kejadian").insert'), false);
    assert.equal(service.includes('from("laporan_penanganan").insert'), false);
    assert.match(service, /rpc\("simpan_laporan"/);

    const sql = readFileSync(join(ROOT, "supabase/migrations/20261201130000_simpan_laporan_transaksional.sql"), "utf8");
    assert.match(sql, /revoke all on function public\.simpan_laporan\(text, jsonb, jsonb\) from public, anon, authenticated/);
    assert.match(sql, /set search_path = ''/);
  });

  it("rute laporan tidak mengirim galat Postgres mentah ke warga", () => {
    for (const tipe of ["kejadian", "penanganan"]) {
      const src = readFileSync(join(ROOT, `src/app/api/laporan/${tipe}/route.ts`), "utf8");
      assert.equal(src.includes("err.message : \"Submit failed\""), false, tipe);
      assert.match(src, /Laporan gagal disimpan/);
    }
  });
});
