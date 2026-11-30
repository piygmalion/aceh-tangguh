import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { AdminProfile } from "../auth/types";
import type { AdminRole } from "../supabase/types";
import { kibPerluAlokasiUlang, resolveKejadianKabWrite } from "./kejadian-scope";

function staff(role: AdminRole, wilayah?: { kode?: string | null; nama?: string | null }): AdminProfile {
  return {
    userId: "u-p2",
    email: "p2@example.test",
    role,
    displayName: role,
    createdAt: "2026-01-01T00:00:00.000Z",
    kodeKabupaten: wilayah?.kode ?? null,
    kabupaten: wilayah?.nama ?? null,
    kodeKecamatan: null,
    kecamatan: null,
    kodeDesaKelurahan: null,
    desa: null,
  };
}

const kab1101 = staff("admin_kabkota", { kode: "1101" });

describe("resolveKejadianKabWrite (P2-02, P2-03)", () => {
  it("fills an empty header with the kab scope", () => {
    assert.deepEqual(resolveKejadianKabWrite(kab1101, {}), {
      ok: true,
      kab: { kode: "1101", nama: "Aceh Selatan" },
    });
  });

  it("rejects another kab code from a kab-scoped actor", () => {
    assert.deepEqual(resolveKejadianKabWrite(kab1101, { kode_kabupaten: "1103" }), {
      ok: false,
      status: 403,
      error: "forbidden",
    });
  });

  it("treats a kab name like its code", () => {
    const own = resolveKejadianKabWrite(kab1101, { kabupaten: "aceh selatan" });
    assert.equal(own.ok, true);
    assert.equal(own.ok && own.kab?.kode, "1101");
    assert.equal(resolveKejadianKabWrite(kab1101, { kabupaten: "Aceh Timur" }).ok, false);
  });

  it("rejects a kab that is not in the catalog for kab-scoped actors", () => {
    assert.equal(resolveKejadianKabWrite(kab1101, { kode_kabupaten: "9999" }).ok, false);
  });

  it("accepts a scope stored as a kab name", () => {
    const byName = staff("admin_kabkota", { nama: "Aceh Selatan" });
    assert.equal(resolveKejadianKabWrite(byName, { kode_kabupaten: "1101" }).ok, true);
    assert.equal(resolveKejadianKabWrite(byName, { kode_kabupaten: "1103" }).ok, false);
  });

  it("fails closed for a kab actor without a profile kab", () => {
    assert.equal(resolveKejadianKabWrite(staff("admin_kabkota"), {}).ok, false);
  });

  it("lets provincial, super and legacy admin write any kab", () => {
    for (const role of ["admin_provinsi", "super_admin", "admin"] as AdminRole[]) {
      const decision = resolveKejadianKabWrite(staff(role), { kode_kabupaten: "1103" });
      assert.deepEqual(decision, { ok: true, kab: { kode: "1103", nama: "Aceh Timur" } }, role);
    }
  });

  it("keeps the old behaviour for unknown kab from non-kab actors", () => {
    assert.deepEqual(resolveKejadianKabWrite(staff("admin_provinsi"), { kode_kabupaten: "9999" }), {
      ok: true,
      kab: null,
    });
    assert.deepEqual(resolveKejadianKabWrite(staff("super_admin"), {}), { ok: true, kab: null });
  });
});

describe("kibPerluAlokasiUlang (P2-03)", () => {
  const current = { kode_kabupaten: "1101", kode_jenis: 107, tarikh: "2026-03-10" };

  it("is false when nothing KIB-relevant changes", () => {
    assert.equal(kibPerluAlokasiUlang(current, { kode_kabupaten: "1101" }), false);
    assert.equal(kibPerluAlokasiUlang(current, {}), false);
  });

  it("is true when kab, jenis or tarikh changes", () => {
    assert.equal(kibPerluAlokasiUlang(current, { kode_kabupaten: "1103" }), true);
    assert.equal(kibPerluAlokasiUlang(current, { kode_jenis: 101 }), true);
    assert.equal(kibPerluAlokasiUlang(current, { tarikh: "2026-03-11" }), true);
  });
});
