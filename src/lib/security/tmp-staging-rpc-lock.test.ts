import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const ROOT = process.cwd();
const MIGRATION = join(ROOT, "supabase/migrations/20261201071405_lock_tmp_staging_rpcs.sql");
const FUNCTIONS = [
  "_tmp_apply_profil_desa_values(text)",
  "_tmp_buf_append(text)",
  "_tmp_buf_apply()",
  "_tmp_buf_reset()",
];
const TABLES = ["_tmp_sql_buf", "_tmp_b64_parts", "_tmp_sql_b64_chunks", "_remain2_sql_blob"];

describe("kunci RPC staging profil desa (audit backend 2026-12-01)", () => {
  const sql = existsSync(MIGRATION) ? readFileSync(MIGRATION, "utf8").toLowerCase() : "";

  it("migrasi ada", () => {
    assert.equal(existsSync(MIGRATION), true, "20261201071405_lock_tmp_staging_rpcs.sql harus ada");
  });

  it("mencabut EXECUTE keempat fungsi SECURITY DEFINER dari public, anon, authenticated", () => {
    for (const fn of FUNCTIONS) {
      assert.equal(sql.includes(`public.${fn}`), true, `migrasi harus merujuk ${fn}`);
    }
    assert.match(sql, /revoke all on function %s from public, anon, authenticated/);
  });

  it("menyalakan RLS dan mencabut hak Data API pada tabel buffer", () => {
    for (const table of TABLES) {
      assert.equal(sql.includes(`'${table}'`), true, `migrasi harus merujuk ${table}`);
    }
    assert.equal(sql.includes("enable row level security"), true);
    assert.match(sql, /revoke all on table public\.%i from public, anon, authenticated/);
  });

  it("tidak menghapus objek atau baris dan tidak menambah kebijakan", () => {
    assert.equal(/\bdrop\s+(table|function)\b/.test(sql), false);
    assert.equal(/\bdelete\s+from\b/.test(sql), false);
    assert.equal(/\btruncate\b/.test(sql), false);
    assert.equal(sql.includes("create policy"), false);
    assert.equal(sql.includes("grant "), false);
  });
});
