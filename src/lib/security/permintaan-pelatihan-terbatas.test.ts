import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const ROOT = process.cwd();
const MIGRATION = join(ROOT, "supabase/migrations/20261201071600_permintaan_pelatihan_terbatas.sql");
const ROUTE = join(ROOT, "src/app/api/sik/public/route.ts");

describe("permintaan pelatihan publik dibatasi (audit backend 2026-12-01 #5)", () => {
  const sql = existsSync(MIGRATION) ? readFileSync(MIGRATION, "utf8").toLowerCase() : "";
  const route = readFileSync(ROUTE, "utf8");

  it("mencabut insert anon langsung ke tabel", () => {
    assert.match(sql, /drop policy if exists permintaan_pelatihan_insert_anon on public\.permintaan_pelatihan;/);
    assert.match(sql, /revoke insert[^;]*on public\.permintaan_pelatihan from anon;/);
    assert.doesNotMatch(sql, /create policy permintaan_pelatihan_insert_anon/);
  });

  it("batas panjang kolom di tabel", () => {
    assert.match(sql, /permintaan_pelatihan_panjang_chk check/);
    assert.match(sql, /char_length\(judul\) <= 200/);
    assert.match(sql, /char_length\(alamat\) <= 400/);
  });

  it("penghitung rate limit hanya untuk service role", () => {
    assert.match(sql, /alter table public\.rate_limit_hit enable row level security;/);
    assert.match(sql, /revoke all on public\.rate_limit_hit from public, anon, authenticated;/);
    assert.match(sql, /revoke all on function public\.rate_limit_hit\(text, int, int\) from public, anon, authenticated;/);
    assert.match(sql, /grant execute on function public\.rate_limit_hit\(text, int, int\) to service_role;/);
    assert.match(sql, /security definer\s+set search_path = public/);
  });

  it("tanpa operasi destruktif pada data", () => {
    assert.doesNotMatch(sql, /drop table|truncate public|delete from public\.permintaan_pelatihan/);
  });

  it("rute POST menyisipkan lewat service role dengan batas harian global", () => {
    const post = route.slice(route.indexOf("export async function POST"));
    assert.match(post, /createServiceClient\(\)/);
    assert.doesNotMatch(post, /createServerClient\(\)/);
    assert.match(post, /sik-public-pelatihan:global/);
    assert.doesNotMatch(post, /error\.message \}/);
  });
});
