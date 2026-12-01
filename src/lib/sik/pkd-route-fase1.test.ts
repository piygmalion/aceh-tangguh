import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Rute PKD butuh mock modul untuk dijalankan; tes ini mengunci perbaikan Fase 1.3
// di sumbernya. Repro perilaku lengkap ada di laporan bug hunt 2026-12-01.
const src = readFileSync("src/app/api/sik/pkd/route.ts", "utf8");

describe("rute PKD (Fase 1.3)", () => {
  it("GET untuk tahun yang belum dibuka mengembalikan daftar kosong (C4)", () => {
    assert.match(src, /if \(!tahunRow\) \{[\s\S]*?tugas: \[\]/);
    assert.doesNotMatch(src, /if \(tahunRow\) tugasQuery = tugasQuery\.eq/);
  });

  it("finalisasi memakai tahun penilaian tugas dan tidak menimpa tahun yang lebih baru (B12)", () => {
    assert.match(src, /destana_tahun: tahunPenilaian/);
    assert.match(src, /destana_tahun\.lte\.\$\{tahunPenilaian\}/);
    assert.doesNotMatch(src, /destana_tahun: new Date\(\)\.getFullYear\(\)/);
  });

  it("ensure-tugas mengembalikan baris yang ada saat terjadi bentrok unik (P2-09)", () => {
    assert.match(src, /UNIQUE_VIOLATION = "23505"/);
    assert.equal((src.match(/code === UNIQUE_VIOLATION/g) ?? []).length, 2);
  });
});
