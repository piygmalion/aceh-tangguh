import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const MIGRATION = join(
  process.cwd(),
  "supabase/migrations/20261202000000_kejadian_turunan_ikut_induk.sql",
);
const sql = readFileSync(MIGRATION, "utf8").toLowerCase();

function policyBody(name: string): string {
  const start = sql.indexOf(`create policy ${name}`);
  assert.notEqual(start, -1, `${name} harus dibuat ulang`);
  const end = sql.indexOf(";", start);
  return sql.slice(start, end);
}

describe("tabel turunan kejadian mengikuti status induk (tinjauan keamanan 2026-12-01)", () => {
  for (const name of [
    "kejadian_dampak_select_public",
    "kejadian_lokasi_select_public",
    "rehab_kebutuhan_select_public",
    "rehab_monitoring_select_public",
  ]) {
    it(`${name} tidak lagi memakai using (true)`, () => {
      const body = policyBody(name);
      assert.equal(/using\s*\(\s*true\s*\)/.test(body), false);
      assert.match(body, /sik_kejadian_publik\(/);
      assert.match(body, /is_staff\(\)/);
    });
  }

  it("fungsi bantu hanya meloloskan status aktif dan selesai", () => {
    assert.match(sql, /o\.status in \('aktif', 'selesai'\)/);
    assert.match(sql, /set search_path = public/);
  });

  it("migrasi tidak menyentuh aturan tulis atau menghapus baris", () => {
    assert.equal(sql.includes("_write_staff"), true, "hanya disebut di komentar");
    assert.equal(/drop policy[^;]*_write_staff/.test(sql), false);
    assert.equal(/\bdelete\s+from\b/.test(sql), false);
    assert.equal(/\bdrop\s+table\b/.test(sql), false);
  });
});
