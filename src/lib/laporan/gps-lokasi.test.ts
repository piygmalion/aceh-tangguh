import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { applyLokasiCoords, periksaLokasi } from "./gps-lokasi";

const ROOT = process.cwd();

function read(rel: string) {
  return readFileSync(path.join(ROOT, rel), "utf8");
}

describe("applyLokasiCoords", () => {
  it("accepts a point inside Aceh and rounds to six decimals", () => {
    const result = applyLokasiCoords(5.548312345, 95.323812345);
    assert.deepEqual(result, {
      ok: true,
      latitude: 5.548312,
      longitude: 95.323812,
    });
  });

  it("rejects a point outside Aceh", () => {
    const result = applyLokasiCoords(-6.2, 106.8);
    assert.deepEqual(result, { ok: false, reason: "outside_aceh" });
  });

  it("rejects non-finite coordinates", () => {
    assert.deepEqual(applyLokasiCoords(Number.NaN, 95.3), { ok: false, reason: "invalid" });
    assert.deepEqual(applyLokasiCoords(5.5, Number.POSITIVE_INFINITY), {
      ok: false,
      reason: "invalid",
    });
  });
});

describe("GpsCapture map picker", () => {
  it("embeds a MapLibre picker and applies shared coordinate rules", () => {
    const gps = read("src/components/laporan/GpsCapture.tsx");
    assert.match(gps, /LokasiMapPicker|react-map-gl\/maplibre/);
    assert.match(gps, /applyLokasiCoords/);
    assert.match(gps, /data-testid="lokasi-map"/);
    assert.match(gps, /GeolocateControl|getCurrentPosition/);
  });

  it("keeps map hint copy in id and en laporForm", () => {
    const id = JSON.parse(read("messages/id.json")) as {
      laporForm: Record<string, string>;
      laporKejadian: { step: Record<string, string> };
    };
    const en = JSON.parse(read("messages/en.json")) as {
      laporForm: Record<string, string>;
      laporKejadian: { step: Record<string, string> };
    };
    assert.equal(id.laporForm.gpsMapHint.length > 0, true);
    assert.equal(en.laporForm.gpsMapHint.length > 0, true);
    assert.equal(id.laporKejadian.step.lokasi, "Lokasi");
    assert.equal(en.laporKejadian.step.lokasi, "Location");
  });
});

describe("periksaLokasi — tidak ada lokasi bawaan Banda Aceh", () => {
  it("menolak lokasi yang belum dipilih pelapor", () => {
    assert.equal(
      periksaLokasi({ latitude: null, longitude: null, kabupaten_kota: "" }),
      "belum_dipilih"
    );
    assert.equal(
      periksaLokasi({ latitude: 5.5, longitude: null, kabupaten_kota: "Banda Aceh" }),
      "belum_dipilih"
    );
  });

  it("menolak titik di luar Aceh dan kabupaten kosong", () => {
    assert.equal(
      periksaLokasi({ latitude: -6.2, longitude: 106.8, kabupaten_kota: "Banda Aceh" }),
      "luar_aceh"
    );
    assert.equal(
      periksaLokasi({ latitude: 3.25, longitude: 97.2, kabupaten_kota: "  " }),
      "kabupaten_kosong"
    );
  });

  it("menerima titik pilihan pelapor dengan kabupaten", () => {
    assert.equal(
      periksaLokasi({ latitude: 3.25, longitude: 97.2, kabupaten_kota: "Aceh Selatan" }),
      null
    );
  });

  it("kedua formulir lapor mulai tanpa koordinat dan memeriksa lokasi sebelum lanjut", () => {
    for (const berkas of [
      "src/components/laporan/ReportKejadianForm.tsx",
      "src/components/laporan/ReportPenangananForm.tsx",
    ]) {
      const src = read(berkas);
      assert.doesNotMatch(src, /5\.5483|95\.3238/, `${berkas} masih memakai titik bawaan`);
      assert.match(src, /onClick=\{\(\) => keLangkah\(1\)\}/, `${berkas}: Lanjut dari Lokasi harus diperiksa`);
      assert.match(src, /onClick=\{\(\) => keLangkah\(2\)\}/, `${berkas}: Lanjut ke langkah 3 harus diperiksa`);
      assert.match(src, /if \(!keLangkah\(2\)\) return;/, `${berkas}: Kirim harus memeriksa lokasi`);
      assert.match(src, /periksaLokasi/);
      assert.match(src, /<RingkasanLokasi lokasi=\{lokasi\} onUbah=\{\(\) => keLangkah\(0\)\} \/>/, `${berkas}: lokasi harus ditampilkan lagi sebelum kirim`);
    }
  });

  it("pesan lokasi belum dipilih tersedia di id dan en", () => {
    for (const lang of ["id", "en"]) {
      const msg = JSON.parse(read(`messages/${lang}.json`)) as { laporForm: Record<string, string> };
      assert.ok(msg.laporForm.lokasiBelumDipilih);
      assert.ok(msg.laporForm.kabupatenBelumDipilih);
      assert.ok(msg.laporForm.ringkasanJudul);
      assert.ok(msg.laporForm.ringkasanUbah);
    }
  });
});
