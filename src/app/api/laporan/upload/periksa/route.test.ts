import { baca, operasi, permintaan, siapkan, urlModul } from "@/test/route";
import type { OpsiPalsu } from "@/test/supabase-palsu";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const route = () => import(urlModul("src/app/api/laporan/upload/periksa/route.ts"));
const PATH = "kejadian/video-masuk/0d6f6a3e-1b2c-4d5e-8f90-123456789abc.mp4";
const AKHIR = "kejadian/video/0d6f6a3e-1b2c-4d5e-8f90-123456789abc.mp4";

function kotak(tipe: string, isi: Buffer = Buffer.alloc(0)): Buffer {
  const h = Buffer.alloc(8);
  h.writeUInt32BE(8 + isi.length, 0);
  h.write(tipe, 4, "ascii");
  return Buffer.concat([h, isi]);
}

/** Video ISO-BMFF minimal: ftyp dengan brand tertentu, moov, mdat; opsional udta berisi GPS. */
function ftyp(brand: string, gps = false): Uint8Array<ArrayBuffer> {
  const f = Buffer.alloc(16);
  f.write(brand, 0, "ascii");
  const moovIsi = [kotak("mvhd", Buffer.alloc(100))];
  if (gps) moovIsi.push(kotak("udta", kotak("\u00a9xyz", Buffer.from("+05.5483+095.3238/", "latin1"))));
  const b = Buffer.concat([kotak("ftyp", f), kotak("moov", Buffer.concat(moovIsi)), kotak("mdat", Buffer.alloc(16))]);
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

  it("video dengan GPS: salinan bersih disimpan, asli di karantina dihapus (P4-06)", async () => {
    const { POST } = await route();
    let tersimpan: Uint8Array | null = null;
    const o = opsi(ftyp("isom", true));
    o.rpc!["storage.upload"] = (masukan: unknown) => {
      const [, isi] = (masukan as { args: [string, Buffer] }).args;
      tersimpan = new Uint8Array(isi);
      return { data: { path: AKHIR }, error: null };
    };
    siapkan({ opsi: o });
    const { status, json } = await baca(await POST(permintaan("/api/laporan/upload/periksa", { body: { path: PATH } })));
    assert.equal(status, 200, JSON.stringify(json));
    assert.equal((json as { path: string }).path, AKHIR);
    assert.ok(operasi().includes("storage.laporan-media.upload"));
    assert.ok(operasi().includes("storage.laporan-media.remove"));
    assert.ok(!operasi().includes("storage.laporan-media.move"));
    assert.ok(tersimpan, "salinan bersih diunggah");
    assert.equal(Buffer.from(tersimpan!).includes(Buffer.from("+05.5483")), false);
  });

  it("struktur video rusak ditolak dan berkasnya dihapus", async () => {
    const { POST } = await route();
    const rusak = ftyp("isom");
    new DataView(rusak.buffer).setUint32(24, 0xffff); // ukuran moov melewati akhir berkas
    siapkan({ opsi: opsi(rusak) });
    assert.equal((await POST(permintaan("/api/laporan/upload/periksa", { body: { path: PATH } }))).status, 400);
    assert.ok(operasi().includes("storage.laporan-media.remove"));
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
