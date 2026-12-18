import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { kelompokkanPerWilayah, normalisasiTelepon, type NomorItem } from "./telepon";

describe("normalisasiTelepon", () => {
  it("memformat nomor kantor dengan kode area empat digit", () => {
    assert.deepEqual(normalisasiTelepon("065621026"), { tampil: "0656-21026", tel: "065621026" });
    assert.deepEqual(normalisasiTelepon("(0651) 34783"), { tampil: "0651-34783", tel: "065134783" });
    assert.deepEqual(normalisasiTelepon("0651-77557767"), { tampil: "0651-77557767", tel: "065177557767" });
  });

  it("memformat nomor seluler per empat digit tanpa membuang digit", () => {
    assert.deepEqual(normalisasiTelepon("085223150090"), { tampil: "0852-2315-0090", tel: "085223150090" });
    assert.deepEqual(normalisasiTelepon("0812 6099 8525"), { tampil: "0812-6099-8525", tel: "081260998525" });
    assert.deepEqual(normalisasiTelepon("08116713113"), { tampil: "0811-6713-113", tel: "08116713113" });
  });

  it("membiarkan nomor darurat pendek", () => {
    assert.deepEqual(normalisasiTelepon("112"), { tampil: "112", tel: "112" });
    assert.deepEqual(normalisasiTelepon(" 129 "), { tampil: "129", tel: "129" });
  });

  it("mempertahankan awalan +62 untuk tel dan menampilkannya dalam bentuk nasional", () => {
    assert.deepEqual(normalisasiTelepon("+62 651 34783"), { tampil: "0651-34783", tel: "+6265134783" });
    assert.deepEqual(normalisasiTelepon("+62 852-2315-0090"), { tampil: "0852-2315-0090", tel: "+6285223150090" });
  });

  it("tidak membuat tautan untuk isian kosong atau tanpa digit", () => {
    assert.deepEqual(normalisasiTelepon(""), { tampil: "", tel: null });
    assert.deepEqual(normalisasiTelepon("belum ada"), { tampil: "belum ada", tel: null });
  });
});

describe("kelompokkanPerWilayah", () => {
  const items: NomorItem[] = [
    { id: "a", kategori: "BPBD", nama: "BPBD Aceh Besar", telepon: "08116713113", kabupaten: "Aceh Besar" },
    { id: "b", kategori: "DARURAT", nama: "Darurat", telepon: "112", kabupaten: null },
    { id: "c", kategori: "POLISI", nama: "Polres Pidie", telepon: "0653-21313", kabupaten: "Pidie" },
    { id: "d", kategori: "BPBD", nama: "BPBA", telepon: "(0651) 34783", kabupaten: null },
  ];

  it("menaruh nomor provinsi dan nasional di depan tanpa saringan", () => {
    assert.deepEqual(
      kelompokkanPerWilayah(items, null).map((i) => i.id),
      ["b", "d", "a", "c"],
    );
  });

  it("menyaring satu kabupaten dan tetap menyertakan nomor provinsi dan nasional", () => {
    assert.deepEqual(
      kelompokkanPerWilayah(items, "Aceh Besar").map((i) => i.id),
      ["b", "d", "a"],
    );
  });

  it("mengembalikan daftar kabupaten unik berurutan alfabet", async () => {
    const { daftarKabupaten } = await import("./telepon");
    assert.deepEqual(daftarKabupaten(items), ["Aceh Besar", "Pidie"]);
  });
});
