import { baca, permintaan, siapkan, urlModul } from "@/test/route";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const route = () => import(urlModul("src/app/api/sik/public/route.ts"));

describe("GET /api/sik/public?kind=nomor-penting", () => {
  it("mengembalikan baris nomor penting untuk anon", async () => {
    const { GET } = await route();
    siapkan({
      db: {
        nomor_penting: [
          { id: "n1", kategori: "DARURAT", nama: "Panggilan darurat", telepon: "112", kabupaten: null, urutan: 1 },
        ],
      },
    });
    const { status, json } = await baca(await GET(permintaan("/api/sik/public?kind=nomor-penting")));
    assert.equal(status, 200, JSON.stringify(json));
    assert.equal((json?.items as unknown[]).length, 1);
  });

  // Audit desain 2026-12-18 #2: galat basis data tidak boleh tampil sebagai daftar kosong.
  it("502 saat kueri gagal, bukan daftar kosong", async () => {
    const { GET } = await route();
    siapkan({ opsi: { galat: { "nomor_penting:select": { message: "boom", code: "XX000" } } } });
    const { status, json } = await baca(await GET(permintaan("/api/sik/public?kind=nomor-penting")));
    assert.equal(status, 502, JSON.stringify(json));
    assert.equal(json?.items, undefined);
  });
});
