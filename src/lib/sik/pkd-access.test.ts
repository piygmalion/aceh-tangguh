import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { AdminProfile } from "../auth/types";
import type { AdminRole } from "../supabase/types";
import { authorizePkdAksi, PKD_STATUS_ASAL, type PkdTugasRef } from "./pkd-access";

function staff(
  role: AdminRole,
  wilayah?: { kode?: string | null; nama?: string | null; desa?: string | null },
): AdminProfile {
  return {
    userId: "u-pkd",
    email: "pkd@example.test",
    role,
    displayName: role,
    createdAt: "2026-01-01T00:00:00.000Z",
    kodeKabupaten: wilayah?.kode ?? null,
    kabupaten: wilayah?.nama ?? null,
    kodeKecamatan: null,
    kecamatan: null,
    kodeDesaKelurahan: wilayah?.desa ?? null,
    desa: null,
  };
}

const DESA_A = "1101012001";
const tugas = (status: string, desa = DESA_A, kab = "1101"): PkdTugasRef => ({
  kode_desa_kelurahan: desa,
  kode_kabupaten: kab,
  kabupaten: null,
  status,
});

const desaA = staff("admin_desa", { kode: "1101", desa: DESA_A });
const penilai = staff("penilai_pkd");
const provinsi = staff("admin_provinsi");

describe("authorizePkdAksi — pemilik tugas (P2-06)", () => {
  it("rejects a desa submitting another desa's tugas", () => {
    assert.deepEqual(authorizePkdAksi(desaA, "submit", tugas("draft", "1103022002", "1103")), {
      ok: false,
      status: 403,
      error: "forbidden",
    });
  });

  it("lets the owning desa and owning kab answer and submit", () => {
    assert.deepEqual(authorizePkdAksi(desaA, "submit", tugas("draft")), { ok: true });
    assert.deepEqual(authorizePkdAksi(desaA, "jawab", tugas("returned")), { ok: true });
    const kab = staff("admin_kabkota", { kode: "1101" });
    assert.deepEqual(authorizePkdAksi(kab, "submit", tugas("draft")), { ok: true });
    assert.equal(authorizePkdAksi(kab, "submit", tugas("draft", "1103022002", "1103")).ok, false);
  });
});

describe("authorizePkdAksi — transisi status (P2-06)", () => {
  it("does not let submit reopen a final tugas", () => {
    assert.deepEqual(authorizePkdAksi(desaA, "submit", tugas("final")), {
      ok: false,
      status: 409,
      error: "status tugas tidak mengizinkan aksi ini",
    });
  });

  it("blocks answering a locked tugas", () => {
    assert.equal(authorizePkdAksi(desaA, "jawab", tugas("locked")).ok, false);
  });

  it("requires final to come from locked or in_review", () => {
    assert.equal(authorizePkdAksi(penilai, "final", tugas("draft")).ok, false);
    assert.deepEqual(authorizePkdAksi(penilai, "final", tugas("locked")), { ok: true });
  });

  it("lets penilai evaluate a locked tugas", () => {
    assert.deepEqual(authorizePkdAksi(penilai, "evaluasi", tugas("locked")), { ok: true });
    assert.equal(authorizePkdAksi(penilai, "evaluasi", tugas("submitted")).ok, false);
  });
});

describe("authorizePkdAksi — peran (P2-07, keputusan pemilik)", () => {
  it("accepts the legacy admin role as provinsi", () => {
    assert.deepEqual(authorizePkdAksi(staff("admin"), "kunci", tugas("submitted")), { ok: true });
  });

  it("rejects kab and desa for penilai-only actions", () => {
    assert.equal(authorizePkdAksi(staff("admin_kabkota", { kode: "1101" }), "kunci", tugas("submitted")).ok, false);
    assert.equal(authorizePkdAksi(desaA, "final", tugas("locked")).ok, false);
  });

  it("lets only provinsi and super reopen a final tugas", () => {
    assert.deepEqual(authorizePkdAksi(provinsi, "buka", tugas("final")), { ok: true });
    assert.deepEqual(authorizePkdAksi(staff("super_admin"), "buka", tugas("final")), { ok: true });
    assert.deepEqual(authorizePkdAksi(penilai, "buka", tugas("final")), {
      ok: false,
      status: 403,
      error: "forbidden",
    });
    assert.deepEqual(authorizePkdAksi(penilai, "buka", tugas("locked")), { ok: true });
  });

  it("exposes the allowed source statuses per action", () => {
    assert.deepEqual([...PKD_STATUS_ASAL.submit], ["draft", "returned"]);
    assert.ok(PKD_STATUS_ASAL.buka.includes("final"));
  });
});
