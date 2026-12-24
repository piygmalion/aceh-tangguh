import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const read = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");
const KUNCI = ["loading", "error", "retry", "filterLabel", "filterAll", "callAria", "empty"] as const;

describe("audit desain D1: nomor penting publik", () => {
  const src = read("src/components/sik/NomorPentingList.tsx");

  it("nomor bisa ditekan lewat tautan tel: dari normalisasiTelepon", () => {
    assert.match(src, /normalisasiTelepon/);
    assert.match(src, /href=\{`tel:\$\{/);
    assert.match(src, /aria-label=\{t\("callAria"/);
  });

  it("memisahkan keadaan memuat, gagal, dan kosong", () => {
    assert.match(src, /isPending/);
    assert.match(src, /isError/);
    assert.match(src, /refetch/);
    assert.match(src, /<Skeleton/);
  });

  it("punya saringan kabupaten berlabel", () => {
    assert.match(src, /<select/);
    assert.match(src, /t\("filterLabel"\)/);
    assert.match(src, /kelompokkanPerWilayah/);
  });

  it("semua kunci terjemahan ada di id dan en", () => {
    for (const loc of ["id", "en"]) {
      const msgs = JSON.parse(read(`messages/${loc}.json`)) as { nomorPentingPublic: Record<string, string> };
      for (const k of KUNCI) assert.ok(msgs.nomorPentingPublic[k], `${loc}: nomorPentingPublic.${k}`);
    }
  });

  it("route publik tidak menelan galat nomor_penting", () => {
    const api = read("src/app/api/sik/public/route.ts");
    assert.match(api, /from\("nomor_penting"\)[\s\S]{0,200}error/);
  });
});
