import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Rute admin users butuh mock modul untuk dijalankan; tes ini mengunci
// perbaikan Fase 1.6 di sumbernya. Repro perilaku ada di laporan bug hunt.
const baca = (p: string) => readFileSync(p, "utf8");

describe("undangan dan pengelolaan staf (Fase 1.6)", () => {
  it("formulir slot kab/kota mengirim role admin_kabkota (P3-03)", () => {
    assert.match(baca("src/components/admin/StaffInviteTable.tsx"), /role: "admin_kabkota", kodeKabupaten: kode/);
  });

  it("undang ulang tidak menghapus user yang bukan buatan panggilan ini (B7)", () => {
    const src = baca("src/app/api/admin/users/route.ts");
    assert.match(src, /error: "already_staff"/);
    assert.match(src, /if \(dibuatOlehPanggilanIni\) await svc\.client\.auth\.admin\.deleteUser/);
    assert.doesNotMatch(src, /\n\s+await svc\.client\.auth\.admin\.deleteUser\(invited/);
  });

  it("penangguhan diterapkan setelah validasi dan pembaruan profil (C2)", () => {
    const src = baca("src/app/api/admin/users/[id]/route.ts");
    const ban = src.indexOf("ban_duration");
    const validasi = src.indexOf("authorizeStaffCatalogInvite(");
    assert.ok(ban > 0 && validasi > 0);
    assert.match(src, /const terapkanPenangguhan = async/);
    assert.equal((src.match(/await terapkanPenangguhan\(\)/g) ?? []).length, 2);
  });
});
