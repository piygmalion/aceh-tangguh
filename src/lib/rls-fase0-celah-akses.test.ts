import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const ROOT = process.cwd();
const read = (rel: string) => readFileSync(path.join(ROOT, rel), "utf8");
const MIGRATION = "supabase/migrations/20261201120000_rls_fase0_celah_akses.sql";

/** Bug hunt 1 Des 2026, Fase 0. Uji kering penuh dijalankan di PGlite (35 kasus peran), lihat PR. */
describe("RLS Fase 0: celah akses", () => {
  const sql = read(MIGRATION);

  it("A3: pkd_tahun hanya INSERT untuk peran PKD; ubah/hapus hanya walidata", () => {
    assert.match(sql, /drop policy if exists pkd_tahun_write_staff on public\.pkd_tahun;/);
    assert.match(sql, /create policy pkd_tahun_insert_staff on public\.pkd_tahun\s+for insert/);
    assert.match(sql, /create policy pkd_tahun_modify_walidata on public\.pkd_tahun\s+for all to authenticated\s+using \(public\.is_walidata\(\)\)/);
  });

  it("B2: trigger menjaga status, indeks, level, dan evaluasi dari pemilik tugas", () => {
    assert.match(sql, /create trigger pkd_tugas_jaga_pemilik\s+before insert or update or delete on public\.pkd_tugas/);
    assert.match(sql, /create trigger pkd_jawaban_jaga_pemilik\s+before insert or update or delete on public\.pkd_jawaban/);
    assert.match(sql, /old\.status in \('draft', 'returned'\) and new\.status = 'submitted'/);
  });

  it("B-P2-04: sik_kab_ok mewajibkan kode dan nama yang terisi menunjuk kab sendiri", () => {
    assert.match(sql, /nullif\(btrim\(p_kode\), ''\) is null or public\.sik_kab_kode\(p_kode\) is not distinct from own\.kode/);
    assert.match(sql, /nullif\(btrim\(p_nama\), ''\) is null or public\.sik_kab_kode\(p_nama\) is not distinct from own\.kode/);
  });

  it("B-P1-09 dan B-P1-10: sdb_validasi dan overlay_calon_kejadian memakai modul dan kab", () => {
    assert.match(sql, /status = 'diajukan' or public\.is_walidata\(\)/);
    assert.equal((sql.match(/on public\.overlay_calon_kejadian/g) ?? []).length >= 3, true);
    assert.doesNotMatch(sql, /overlay_calon_kejadian[^;]*public\.is_ops\(\)/);
  });

  it("B13: publikasi_kegiatan punya kebijakan tulis super_admin", () => {
    for (const cmd of ["insert", "update", "delete"]) {
      assert.match(sql, new RegExp(`create policy publikasi_kegiatan_${cmd}_super`));
    }
  });

  it("C12: insert anon panduan_unknown dicabut dan rute memakai service role", () => {
    assert.match(sql, /drop policy if exists panduan_unknown_insert_anon/);
    assert.match(sql, /revoke insert, update, delete, truncate on public\.panduan_unknown from anon/);
    const route = read("src/app/api/panduan/unknown/route.ts");
    assert.match(route, /createServiceClient\(\)/);
    assert.doesNotMatch(route, /createServerClient/);
  });
});
