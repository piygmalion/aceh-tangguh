import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { kegiatanFromRow } from "@/lib/anggaran";

// Bentuk baris produksi 2026-12-01: kolom teks kosong, total_rp 0, isi asli di payload.
const barisImpor = {
  id: "k1",
  tahun: 2026,
  nama: "Sosialisasi siaga banjir",
  skpd: "Dinas Sosial",
  fase: "",
  kategori: "",
  total_rp: 0,
  payload: {
    nama_kegiatan: "Sosialisasi siaga banjir",
    fase_penanganan: "kesiapsiagaan",
    kategori_kegiatan: "edukasi_dan_sosialisasi",
    jumlah_anggaran_rp: 67050000,
    skpd: ["Dinas Sosial"],
    tahun_anggaran: 2026,
  },
  updated_at: "2026-08-23T08:32:56Z",
};

describe("kegiatanFromRow (P3-04)", () => {
  it("data impor yang belum disunting tampil sama seperti sebelumnya", () => {
    const k = kegiatanFromRow(barisImpor as never);
    assert.equal(k.fase_penanganan, "kesiapsiagaan");
    assert.equal(k.kategori_kegiatan, "edukasi_dan_sosialisasi");
    assert.equal(k.jumlah_anggaran_rp, 67050000);
    assert.deepEqual(k.skpd, ["Dinas Sosial"]);
  });

  it("suntingan kolom lewat Database explorer menang atas payload", () => {
    const k = kegiatanFromRow({
      ...barisImpor,
      nama: "Sosialisasi siaga banjir (revisi)",
      fase: "mitigasi",
      total_rp: 70000000,
      skpd: "BPBD",
    } as never);
    assert.equal(k.nama_kegiatan, "Sosialisasi siaga banjir (revisi)");
    assert.equal(k.fase_penanganan, "mitigasi");
    assert.equal(k.jumlah_anggaran_rp, 70000000);
    assert.equal(k.skpd[0], "BPBD");
  });
});
