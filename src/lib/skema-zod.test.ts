import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pesanValidasi } from "@/lib/laporan/api-error";
import { kejadianSubmitSchema, penangananSubmitSchema } from "@/lib/laporan/schemas";
import { LAPORAN_JENIS_SLUGS } from "@/lib/sik/juklak";
import {
  dampakSchema,
  kejadianWizardSchema,
  korbanTerpilahSchema,
  pengungsianKajiSchema,
  permintaanPelatihanSchema,
  verifikasiSchema,
} from "@/lib/sik/schemas";

const pelapor = { nama: "Uji", nik: "1".repeat(16), telepon: "08123456789" };
const lokasi = { latitude: 5.5, longitude: 95.3, kabupaten_kota: "Banda Aceh" };
const kejadian = { jenis_bencana: LAPORAN_JENIS_SLUGS[0], lokasi, pelapor, consent: true };

describe("skema laporan", () => {
  it("jawaban kosong diisi objek, isi bebas dipertahankan, kunci asing dibuang", () => {
    assert.deepEqual(kejadianSubmitSchema.parse(kejadian).jawaban, {});
    const r = kejadianSubmitSchema.parse({ ...kejadian, jawaban: { a: 1, b: ["x"], c: null }, asing: 1 });
    assert.deepEqual(r.jawaban, { a: 1, b: ["x"], c: null });
    assert.ok(!("asing" in r));
  });

  it("galat tetap menjadi kalimat berlabel untuk warga", () => {
    const pesan = (v: unknown) => {
      const r = kejadianSubmitSchema.safeParse(v);
      assert.ok(!r.success);
      return pesanValidasi(r.error);
    };
    assert.equal(
      pesan({ ...kejadian, pelapor: { nama: "Uji", nik: pelapor.nik } }),
      "Periksa isian berikut: telepon atau email.",
    );
    assert.equal(pesan({ ...kejadian, pelapor: { ...pelapor, nik: "12" } }), "Periksa isian berikut: NIK (16 digit).");
    assert.equal(pesan({ ...kejadian, pelapor: { ...pelapor, email: "bukan" } }), "Periksa isian berikut: email.");
    assert.equal(pesan({ ...kejadian, consent: false }), "Periksa isian berikut: persetujuan penggunaan data.");
  });

  it("laporan penanganan mengisi bawaan daftar", () => {
    const r = penangananSubmitSchema.parse({
      jenis_bencana: LAPORAN_JENIS_SLUGS[0],
      tipe_laporan: "umpan_balik",
      tanggal_penanganan: "2026-01-31",
      lokasi,
      pelapor,
      deskripsi_penanganan: "d".repeat(50),
      consent: true,
    });
    assert.deepEqual([r.pelaku_penanganan, r.jenis_bantuan, r.jawaban], [[], [], {}]);
  });
});

describe("skema SIK", () => {
  it("sel korban yang tidak diisi menjadi 0", () => {
    const nol = { L: 0, P: 0 };
    assert.deepEqual(korbanTerpilahSchema.parse({ luka: { anak: { L: 2 } } }), {
      luka: { anak: { L: 2, P: 0 }, dewasa: nol, lansia: nol },
    });
  });

  it("rincian bernilai null dan kunci bebas diterima", () => {
    assert.deepEqual(dampakSchema.parse({ tanggal: "2026-01-31", kerugian_rinci: { rumah: 10, jalan: null } }).kerugian_rinci, {
      rumah: 10,
      jalan: null,
    });
    assert.equal(dampakSchema.safeParse({ tanggal: "2026-01-31", kerugian_rinci: { rumah: -1 } }).success, false);
  });

  it("id menerima semua bentuk UUID yang diterima Postgres, bukan hanya RFC 9562", () => {
    const id = "11111111-1111-1111-1111-111111111111";
    assert.equal(verifikasiSchema.parse({ laporan_id: id }).laporan_id, id);
    assert.ok(pengungsianKajiSchema.safeParse({ tempat_pengungsian_id: id, tanggal: "2026-01-31" }).success);
    assert.equal(verifikasiSchema.safeParse({ laporan_id: "bukan-uuid" }).success, false);
  });

  it("wizard kejadian menolak waktu yang tidak terbaca", () => {
    const dasar = { jenis_bencana: "Banjir", nama_kejadian: "Banjir uji" };
    assert.ok(kejadianWizardSchema.safeParse({ ...dasar, waktu_kejadian: "2026-01-31T00:00:00Z" }).success);
    assert.equal(kejadianWizardSchema.safeParse({ ...dasar, waktu_kejadian: "kemarin sore" }).success, false);
  });

  it("kontak pelatihan boleh kosong, email salah ditolak", () => {
    const p = { judul: "Pelatihan", desa: "Uji", tanggal_rencana: "2026-01-31", kontak_nama: "Uji", alamat: "Jalan Uji" };
    assert.ok(permintaanPelatihanSchema.safeParse({ ...p, kontak_email: "", kontak_telepon: "" }).success);
    assert.equal(permintaanPelatihanSchema.safeParse({ ...p, kontak_email: "bukan" }).success, false);
  });
});
