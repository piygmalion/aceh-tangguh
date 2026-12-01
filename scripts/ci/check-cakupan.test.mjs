import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bacaLcov, periksaCakupan } from "./check-cakupan.mjs";

const LCOV = "TN:\nSF:src/lib/a.ts\nLF:10\nLH:9\nend_of_record\nTN:\nSF:src/lib/b.ts\nLF:10\nLH:8\nend_of_record\n";

describe("check-cakupan", () => {
  it("menghitung total dari LF/LH", () => {
    const r = periksaCakupan(bacaLcov(LCOV), ["src/lib/a.ts", "src/lib/b.ts"], 85);
    assert.equal(r.total, 85);
    assert.deepEqual(r.galat, []);
  });

  it("gagal di bawah batas", () => {
    const r = periksaCakupan(bacaLcov(LCOV), ["src/lib/a.ts", "src/lib/b.ts"], 90);
    assert.match(r.galat[0], /di bawah 90%/);
  });

  it("gagal bila ada berkas logika yang tidak dimuat tes, kecuali berkas tipe yang diizinkan", () => {
    const r = periksaCakupan(bacaLcov(LCOV), ["src/lib/a.ts", "src/lib/b.ts", "src/lib/baru.ts", "src/lib/supabase/types.ts"], 85);
    assert.deepEqual(r.tanpaTes, ["src/lib/baru.ts"]);
    assert.equal(r.galat.length, 1);
  });
});
