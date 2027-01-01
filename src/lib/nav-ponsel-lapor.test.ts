import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const read = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");
const nav = read("src/components/SiteNav.tsx");
const mobile = nav.slice(nav.indexOf('data-nav-ia="mobile"'));
const header = nav.slice(nav.indexOf("<header"), nav.indexOf('id="mobile-nav"'));

/** Audit desain 2026-12-18 #6: Lapor tersembunyi di dasar menu ponsel. */
describe("audit desain D4: Lapor di depan pada header dan menu ponsel", () => {
  it("menu ponsel membuka dengan dua tautan lapor sebelum Peta", () => {
    const items = nav.slice(nav.indexOf("const laporItems"), nav.indexOf("];", nav.indexOf("const laporItems")));
    assert.match(items, /"\/lapor\/kejadian"/);
    assert.match(items, /"\/lapor\/penanganan"/);
    const lapor = mobile.indexOf("laporItems.map");
    const peta = mobile.indexOf("peta.href");
    assert.ok(lapor > -1, "tautan lapor ada di menu ponsel");
    assert.ok(lapor < peta, "lapor sebelum Peta");
  });

  it("menu ponsel tidak lagi memakai dropdown lapor di dasar menu", () => {
    assert.doesNotMatch(mobile, /<ReportLaporDropdown/);
  });

  it("header ponsel punya tombol Lapor oranye", () => {
    assert.match(header, /href="\/lapor"[\s\S]{0,120}NAV_LAPOR_FILL/);
    assert.match(header, /t\("laporShort"\)/);
  });

  it("masuk staf pindah ke dalam menu di ponsel", () => {
    assert.match(header, /hidden lg:block[^>]*>\s*<AuthMenu \/>/);
    assert.match(mobile, /<AuthMenu labelSelalu \/>/);
  });

  it("menu ponsel memuat nomor darurat 112 dan 117", () => {
    assert.match(mobile, /tel:112/);
    assert.match(mobile, /tel:117/);
  });

  it("isian Lapor memakai token oranye --aksi dengan teks --aksi-fg", async () => {
    const { NAV_LAPOR_FILL } = await import("./nav-chrome");
    assert.match(NAV_LAPOR_FILL, /bg-\[var\(--aksi\)\]/);
    assert.match(NAV_LAPOR_FILL, /text-\[var\(--aksi-fg\)\]/);
    assert.match(mobile, /NAV_LAPOR_FILL/);
  });

  it("label pendek ada di id dan en", () => {
    for (const loc of ["id", "en"]) {
      const msgs = JSON.parse(read(`messages/${loc}.json`)) as { nav: Record<string, string> };
      assert.ok(msgs.nav.laporShort, `${loc}: nav.laporShort`);
      assert.ok(msgs.nav.laporShort.length <= 8, `${loc}: laporShort muat di 320px`);
    }
  });
});
