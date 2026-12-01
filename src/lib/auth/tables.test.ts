// Konfigurasi Database Explorer admin harus cocok dengan skema nyata
// (src/test/skema-kolom.json, dibuat dari migrasi oleh npm run test:db).
// Kolom yang salah nama membuat explorer gagal 42703 di produksi.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import skema from "@/test/skema-kolom.json";
import { ADMIN_TABLE_KEYS, ADMIN_TABLES, isAdminTableKey, pickEditablePatch, pickInsertRow } from "./tables";

const kolom = skema as Record<string, string[]>;

describe("ADMIN_TABLES cocok dengan skema", () => {
  it("daftar kunci sama dengan isi konfigurasi", () => {
    assert.deepEqual([...ADMIN_TABLE_KEYS].sort(), Object.keys(ADMIN_TABLES).sort());
    for (const k of ADMIN_TABLE_KEYS) assert.equal(ADMIN_TABLES[k].key, k);
  });

  for (const k of ADMIN_TABLE_KEYS) {
    it(`${k}: tabel, pk, urutan, kolom cari, dan kolom ada di skema`, () => {
      const t = ADMIN_TABLES[k];
      const ada = kolom[k];
      assert.ok(ada, `tabel ${k} tidak ada di skema`);
      const hilang = [t.pk, t.defaultSort.column, ...t.searchable, ...t.columns.map((c) => c.key)].filter(
        (c) => !ada.includes(c),
      );
      assert.deepEqual(hilang, [], `kolom tidak ada di ${k}`);
    });
  }

  it("tidak menampilkan kolom terenkripsi atau hash", () => {
    const rahasia = ADMIN_TABLE_KEYS.flatMap((k) =>
      ADMIN_TABLES[k].columns.filter((c) => /_(enc|hash)$/.test(c.key)).map((c) => `${k}.${c.key}`),
    );
    assert.deepEqual(rahasia, []);
  });

  it("kolom select punya pilihan", () => {
    for (const k of ADMIN_TABLE_KEYS) {
      const t = ADMIN_TABLES[k];
      for (const c of t.columns) {
        if (c.type === "select") assert.ok(c.options?.length, `${k}.${c.key} tanpa pilihan`);
      }
    }
  });
});

describe("penyaring masukan", () => {
  const t = ADMIN_TABLES.reports;
  const sunting = t.columns.find((c) => c.editable)!;
  const kunci = t.columns.find((c) => !c.editable && c.key !== "updated_at");

  it("isAdminTableKey menolak tabel lain", () => {
    assert.equal(isAdminTableKey("reports"), true);
    assert.equal(isAdminTableKey("admin_profiles"), false);
    assert.equal(isAdminTableKey("laporan_pelapor"), false);
  });

  it("patch hanya membawa kolom yang bisa disunting", () => {
    const patch = pickEditablePatch(t, { [sunting.key]: "x", [t.pk]: "ganti-id", role: "super_admin", ...(kunci ? { [kunci.key]: 1 } : {}) });
    assert.deepEqual(Object.keys(patch), [sunting.key]);
  });

  it("insert membuang kolom asing dan updated_at", () => {
    const baris = pickInsertRow(t, { [sunting.key]: "x", updated_at: "2026-01-01", kolom_asing: 1 });
    assert.deepEqual(Object.keys(baris), [sunting.key]);
  });
});
