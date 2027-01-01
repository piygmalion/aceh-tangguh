import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { DATA_SOURCES } from "./data-sources";
import { KELOMPOK_SUMBER, RINGKAS_SUMBER } from "./data-sources-awam";

const read = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

/** Istilah pengembang yang tidak boleh terbaca warga (audit desain 2026-12-18 #3, #19). */
const JARGON =
  /fixture|bukan hex|not official hex|Supabase|NEXT_PUBLIC_|\/api\/|python3|dry-run|bbox|pdsi_staging|Aggregasi|tercile|bucket|kdepum|feature\.id|GeoJSON|PMTiles|\bSTAC\b|Superset|\?id=|\?hazard=/i;

/** Namespace yang hanya tampil di konsol staf atau ekspor statis GitHub Pages (bukan situs publik Vercel). */
const BUKAN_PUBLIK = new Set(["admin", "staticPreview"]);

function semuaTeks(o: unknown, path: string[], out: Array<[string, string]>) {
  if (typeof o === "string") out.push([path.join("."), o]);
  else if (o && typeof o === "object") {
    for (const [k, v] of Object.entries(o)) semuaTeks(v, [...path, k], out);
  }
}

describe("audit desain D3: salinan publik tanpa jargon", () => {
  for (const loc of ["id", "en"]) {
    it(`messages/${loc}.json namespace publik bebas jargon pengembang`, () => {
      const msgs = JSON.parse(read(`messages/${loc}.json`)) as Record<string, unknown>;
      const kena: string[] = [];
      for (const [ns, isi] of Object.entries(msgs)) {
        if (BUKAN_PUBLIK.has(ns)) continue;
        const teks: Array<[string, string]> = [];
        semuaTeks(isi, [ns], teks);
        for (const [k, v] of teks) if (JARGON.test(v)) kena.push(`${k}: ${v.slice(0, 80)}`);
      }
      assert.deepEqual(kena, []);
    });

    it(`banner snapshot (${loc}) tidak menyebut fixture atau Supabase`, () => {
      const msgs = JSON.parse(read(`messages/${loc}.json`)) as { staticPreview: { fixtureBanner: string } };
      assert.doesNotMatch(msgs.staticPreview.fixtureBanner, JARGON);
    });
  }

  it("setiap sumber punya ringkasan awam id dan en tanpa jargon", () => {
    for (const row of DATA_SOURCES) {
      const r = RINGKAS_SUMBER[row.id];
      assert.ok(r, `ringkasan untuk ${row.id}`);
      for (const kolom of ["apa", "dari", "diperbarui", "dipakai"] as const) {
        const [id, en] = r[kolom];
        assert.ok(id && en, `${row.id}.${kolom}`);
        assert.doesNotMatch(id, JARGON, `${row.id}.${kolom} id: ${id}`);
        assert.doesNotMatch(en, JARGON, `${row.id}.${kolom} en: ${en}`);
      }
    }
  });

  it("setiap sumber masuk tepat satu kelompok daftar isi", () => {
    const semua = KELOMPOK_SUMBER.flatMap((k) => k.ids);
    assert.equal(new Set(semua).size, semua.length, "id ganda di kelompok");
    assert.deepEqual([...semua].sort(), DATA_SOURCES.map((r) => r.id).sort());
  });

  it("halaman Sumber data merender ringkasan awam, bukan kolom teknis berbahasa Inggris", () => {
    const src = read("src/app/[locale]/sumber-data/page.tsx");
    assert.match(src, /RINGKAS_SUMBER/);
    assert.match(src, /KELOMPOK_SUMBER/);
    for (const kolom of ["source", "license", "format", "usedFor"]) {
      assert.doesNotMatch(src, new RegExp(`entry\\.${kolom}\\b`), kolom);
    }
    assert.match(src, /href=\{`#\$\{/, "daftar isi berjangkar");
  });

  it("catatan teknis dipindah ke docs/pengembangan/sumber-data-teknis.md", () => {
    const p = "docs/pengembangan/sumber-data-teknis.md";
    assert.ok(existsSync(join(process.cwd(), p)));
    const doc = read(p);
    for (const row of DATA_SOURCES) assert.match(doc, new RegExp(`\`${row.id}\``), row.id);
  });
});

describe("data-sources-awam: pembantu tampilan", () => {
  it("teks memilih bahasa sesuai locale", async () => {
    const { teks } = await import("./data-sources-awam");
    assert.equal(teks(["Halo", "Hello"], "id"), "Halo");
    assert.equal(teks(["Halo", "Hello"], "en"), "Hello");
  });

  it("labelTautan memendekkan alamat menjadi nama host", async () => {
    const { labelTautan } = await import("./data-sources-awam");
    assert.equal(labelTautan("https://www.bmkg.go.id/peringatan-dini/gelombang-tinggi"), "bmkg.go.id");
    assert.equal(labelTautan("/docs/Kepgub_Renduk_PRRPKA_26-28.pdf"), "PDF");
    assert.equal(labelTautan("bukan url"), "bukan url");
  });
});
