import { baca, operasi, permintaan, siapkan, urlModul } from "@/test/route";
import type { OpsiPalsu } from "@/test/supabase-palsu";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const route = () => import(urlModul("src/app/api/laporan/upload/periksa/route.ts"));
const PATH = "kejadian/video-masuk/0d6f6a3e-1b2c-4d5e-8f90-123456789abc.mp4";
const AKHIR = "kejadian/video/0d6f6a3e-1b2c-4d5e-8f90-123456789abc.mp4";

/** Kotak ftyp ISO-BMFF minimal dengan brand tertentu. */
function ftyp(brand: string): Uint8Array<ArrayBuffer> {
  const b = Buffer.alloc(32);
  b.writeUInt32BE(24, 0);
  b.write("ftyp", 4, "ascii");
  b.write(brand, 8, "ascii");
  return new Uint8Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
}

function opsi(isi: Uint8Array<ArrayBuffer> | null, batas = true): OpsiPalsu {
  return {
    rpc: {
      rate_limit_hit: () => ({ data: batas, error: null }),
      "storage.download": () =>
        isi ? { data: new Blob([isi]), error: null } : { data: null, error: { message: "Object not found" } },
      "storage.remove": () => ({ data: [], error: null }),
    },
  };
}

describe("POST /api/laporan/upload/periksa", () => {
  it("origin asing 403, path di luar pola 400, kena batas 429", async () => {
    const { POST } = await route();
    siapkan({ opsi: opsi(ftyp("isom")) });
    assert.equal((await POST(permintaan("/api/laporan/upload/periksa", { body: { path: PATH }, asing: true }))).status, 403);
    siapkan({ opsi: opsi(ftyp("isom")) });
    assert.equal((await POST(permintaan("/api/laporan/upload/periksa", { body: { path: "../rahasia.mp4" } }))).status, 400);
    siapkan({ opsi: opsi(ftyp("isom"), false) });
    assert.equal((await POST(permintaan("/api/laporan/upload/periksa", { body: { path: PATH } }))).status, 429);
  });

  it("video MP4 asli diterima dan dipindah dari karantina", async () => {
    const { POST } = await route();
    siapkan({ opsi: opsi(ftyp("isom")) });
    const { status, json } = await baca(await POST(permintaan("/api/laporan/upload/periksa", { body: { path: PATH } })));
    assert.equal(status, 200, JSON.stringify(json));
    assert.equal((json as { path: string }).path, AKHIR);
    assert.ok(operasi().includes("storage.laporan-media.move"));
    assert.ok(!operasi().includes("storage.laporan-media.remove"));
  });

  it("path video akhir tidak bisa diperiksa ulang", async () => {
    const { POST } = await route();
    siapkan({ opsi: opsi(ftyp("isom")) });
    assert.equal((await POST(permintaan("/api/laporan/upload/periksa", { body: { path: AKHIR } }))).status, 400);
  });

  it("gagal memindah: 502, path karantina tidak dikembalikan", async () => {
    const { POST } = await route();
    const o = opsi(ftyp("isom"));
    o.rpc!["storage.move"] = () => ({ data: null, error: { message: "gagal" } });
    siapkan({ opsi: o });
    assert.equal((await POST(permintaan("/api/laporan/upload/periksa", { body: { path: PATH } }))).status, 502);
  });

  // P3: brand ISO-BMFF bukan video (HEIC, AVIF, M4A) dulu lolos sebagai video/mp4.
  for (const brand of ["heic", "avif", "M4A "]) {
    it(`brand ${brand.trim()} ditolak dan berkasnya dihapus`, async () => {
      const { POST } = await route();
      siapkan({ opsi: opsi(ftyp(brand)) });
      const res = await POST(permintaan("/api/laporan/upload/periksa", { body: { path: PATH } }));
      assert.equal(res.status, 400);
      assert.ok(operasi().includes("storage.laporan-media.remove"));
    });
  }

  it("berkas belum ada 404", async () => {
    const { POST } = await route();
    siapkan({ opsi: opsi(null) });
    assert.equal((await POST(permintaan("/api/laporan/upload/periksa", { body: { path: PATH } }))).status, 404);
  });
});
