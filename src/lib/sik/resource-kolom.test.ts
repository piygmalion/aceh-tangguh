import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Kontrak kolom per tabel, dicek ke skema produksi 2026-12-01 (P2-01, P2-02, P2-08).
const route = readFileSync("src/app/api/sik/resource/route.ts", "utf8");
const baris = (table: string) => route.split("\n").find((l) => l.includes(`table: "${table}"`)) ?? "";

describe("kolom urut dan updated_at resource SIK", () => {
  it("disabilitas_agregat diurutkan menurut updated_at karena tidak punya created_at", () => {
    assert.match(baris("disabilitas_agregat"), /urut: "updated_at"/);
    assert.match(route, /\.order\(spec\.urut,/);
  });

  it("tabel tanpa updated_at tidak dikirimi updated_at saat PATCH", () => {
    for (const t of ["distribusi_personil", "distribusi_peralatan", "distribusi_kebutuhan", "permintaan_pelatihan", "rehab_monitoring", "rehab_penerima"]) {
      assert.match(baris(t), /adaUpdatedAt: false/, t);
    }
    assert.match(route, /spec\.adaUpdatedAt \?/);
  });

  it("dasbor membatasi rehab_monitoring dan rehab_penerima lewat kebutuhan_id kab", () => {
    const dasbor = readFileSync("src/lib/sik/ops-dashboard-load.ts", "utf8");
    assert.match(dasbor, /viaKebutuhan\(asQuery\(from\("rehab_monitoring"\)/);
    assert.match(dasbor, /viaKebutuhan\(asQuery\(from\("rehab_penerima"\)/);
  });
});
