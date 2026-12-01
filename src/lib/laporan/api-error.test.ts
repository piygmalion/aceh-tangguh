import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { kejadianSubmitSchema, penangananSubmitSchema } from "@/lib/laporan/schemas";
import { pesanGalatApi, pesanValidasi } from "@/lib/laporan/api-error";

const lokasi = { latitude: 5.5, longitude: 95.3, kabupaten_kota: "Banda Aceh" };

describe("pesan galat laporan warga (B-P6-02)", () => {
  it("galat zod menjadi satu kalimat yang menyebut field", () => {
    const r = kejadianSubmitSchema.safeParse({
      jenis_bencana: "banjir",
      lokasi,
      pelapor: { nama: "A", nik: "1101010101010001", telepon: "0812" },
      jawaban: {},
      consent: true,
    });
    assert.equal(r.success, false);
    if (!r.success) {
      const pesan = pesanValidasi(r.error);
      assert.match(pesan, /^Periksa isian berikut: /);
      assert.match(pesan, /nama/);
      assert.match(pesan, /nomor telepon/);
      assert.doesNotMatch(pesan, /\[object Object\]/);
    }
  });

  it("kabupaten kosong di form penanganan disebut jelas", () => {
    const r = penangananSubmitSchema.safeParse({
      jenis_bencana: "banjir",
      tipe_laporan: "umpan_balik",
      tanggal_penanganan: "2026-12-01",
      lokasi: { ...lokasi, kabupaten_kota: "" },
      pelapor: { nama: "Warga", nik: "1101010101010001", telepon: "081234567890" },
      deskripsi_penanganan: "x".repeat(60),
    });
    assert.equal(r.success, false);
    if (!r.success) assert.match(pesanValidasi(r.error), /kabupaten\/kota/);
  });

  it("klien membaca string, {message}, dan bentuk flatten lama", () => {
    assert.equal(pesanGalatApi({ error: "Server sibuk" }, "x"), "Server sibuk");
    assert.equal(pesanGalatApi({ error: { message: "Gagal" } }, "x"), "Gagal");
    assert.equal(
      pesanGalatApi({ error: { formErrors: [], fieldErrors: { deskripsi_penanganan: ["too short"] } } }, "x"),
      "Periksa isian berikut: deskripsi penanganan (minimal 50 karakter).",
    );
    assert.equal(pesanGalatApi(null, "cadangan"), "cadangan");
  });
});

describe("form tidak lagi diam (B-P6-01, B-P6-08, B-P6-09)", () => {
  const baca = (p: string) => readFileSync(p, "utf8");

  it("form Lapor Kejadian merender galat dan nomor laporan", () => {
    const src = baca("src/components/laporan/ReportKejadianForm.tsx");
    assert.match(src, /\{galat \? <FieldError>\{galat\}<\/FieldError> : null\}/);
    assert.match(src, /role="status"/);
    assert.match(src, /\{nomorLaporan\}/);
    assert.doesNotMatch(src, /setStatus\(/);
  });

  it("galat unggah foto ditampilkan, bukan hanya console", () => {
    const src = baca("src/components/laporan/FormFieldRenderer.tsx");
    assert.match(src, /<FieldError>\{galatUnggah\[field\.field_key\]\}<\/FieldError>/);
    assert.doesNotMatch(src, /console\.error\(err\)/);
  });

  it("wizard kejadian dan kaji pos mematikan busy saat galat", () => {
    assert.match(baca("src/components/sik/KejadianWizard.tsx"), /Tanggal kejadian wajib diisi/);
    assert.match(baca("src/components/sik/PengungsianKajiForm.tsx"), /\} catch \{\n\s+\/\/ Jaringan putus/);
  });

  it("rute laporan tidak lagi mengirim error.flatten()", () => {
    for (const p of ["src/app/api/laporan/kejadian/route.ts", "src/app/api/laporan/penanganan/route.ts"]) {
      assert.doesNotMatch(baca(p), /flatten\(\)/, p);
    }
  });
});
