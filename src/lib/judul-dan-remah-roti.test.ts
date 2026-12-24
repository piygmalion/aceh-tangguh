import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const read = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

/** Halaman publik dan kunci judul tab di meta.halaman (audit desain 2026-12-18 #8, #9). */
const HALAMAN: Array<{ dir: string; kunci: string; remahRoti: boolean }> = [
  { dir: "peta", kunci: "peta", remahRoti: false },
  { dir: "data-bencana", kunci: "dataBencana", remahRoti: true },
  { dir: "analisis-data", kunci: "analisisData", remahRoti: true },
  { dir: "publikasi", kunci: "publikasi", remahRoti: true },
  { dir: "sumber-data", kunci: "sumberData", remahRoti: true },
  { dir: "metodologi", kunci: "metodologi", remahRoti: true },
  { dir: "destana", kunci: "destana", remahRoti: true },
  { dir: "nomor-penting", kunci: "nomorPenting", remahRoti: true },
  { dir: "pelatihan", kunci: "pelatihan", remahRoti: true },
  { dir: "mitra", kunci: "mitra", remahRoti: true },
  { dir: "lapor", kunci: "lapor", remahRoti: true },
  { dir: "lapor/kejadian", kunci: "laporKejadian", remahRoti: true },
  { dir: "lapor/penanganan", kunci: "laporPenanganan", remahRoti: true },
];

const page = (dir: string) => read(`src/app/[locale]/${dir}/page.tsx`);

describe("audit desain D2: judul tab per halaman", () => {
  for (const h of HALAMAN) {
    it(`${h.dir} mengisi judul tab dari meta.halaman.${h.kunci}`, () => {
      const src = page(h.dir);
      assert.match(src, /export async function generateMetadata/);
      assert.match(src, new RegExp(`judulHalaman\\([^)]*"${h.kunci}"`));
    });
  }

  it("semua kunci meta.halaman ada di id dan en", () => {
    for (const loc of ["id", "en"]) {
      const msgs = JSON.parse(read(`messages/${loc}.json`)) as { meta: { halaman?: Record<string, string> } };
      for (const h of HALAMAN) assert.ok(msgs.meta.halaman?.[h.kunci], `${loc}: meta.halaman.${h.kunci}`);
    }
  });
});

describe("audit desain D2: remah roti bersama", () => {
  for (const h of HALAMAN.filter((x) => x.remahRoti)) {
    it(`${h.dir} memakai RemahRoti, bukan remah roti buatan tangan`, () => {
      const src = page(h.dir);
      assert.match(src, /<RemahRoti/);
      assert.doesNotMatch(src, /\{" · "\}/);
      assert.doesNotMatch(src, /aria-label="Breadcrumb"/);
    });
  }

  it("induk remah roti sesuai struktur menu", () => {
    assert.match(page("data-bencana"), /nav\("data"\)/);
    assert.match(page("publikasi"), /nav\("data"\)/);
    assert.match(page("metodologi"), /href: "\/sumber-data"/);
    assert.doesNotMatch(page("sumber-data"), /href: "\/metodologi"/);
    for (const dir of ["destana", "nomor-penting", "pelatihan", "mitra"]) {
      assert.match(page(dir), /nav\("siaga"\)/, dir);
    }
  });

  it("item terakhir ditandai aria-current dan pemisah disembunyikan dari pembaca layar", () => {
    const src = read("src/components/RemahRoti.tsx");
    assert.match(src, /aria-current="page"/);
    assert.match(src, /BreadcrumbSeparator/);
    assert.doesNotMatch(src, /role="link"/);
  });
});

describe("audit desain D2: halaman 404 berlocale", () => {
  it("rute tangkap-semua memanggil notFound", () => {
    assert.ok(existsSync(join(process.cwd(), "src/app/[locale]/[...lainnya]/page.tsx")));
    assert.match(read("src/app/[locale]/[...lainnya]/page.tsx"), /notFound\(\)/);
  });

  it("not-found berlocale memakai navigasi situs dan tiga tujuan", () => {
    const src = read("src/app/[locale]/not-found.tsx");
    assert.match(src, /<SiteNav/);
    assert.match(src, /<SiteFooter/);
    for (const href of ["/peta", "/lapor", "/nomor-penting"]) assert.match(src, new RegExp(`"${href}"`));
  });

  it("kunci notFound ada di id dan en", () => {
    for (const loc of ["id", "en"]) {
      const msgs = JSON.parse(read(`messages/${loc}.json`)) as { notFound?: Record<string, string> };
      for (const k of ["title", "lead", "home", "peta", "lapor", "nomorPenting"]) {
        assert.ok(msgs.notFound?.[k], `${loc}: notFound.${k}`);
      }
    }
  });
});
