import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { computeUrgency } from "@/lib/laporan/crypto";
import { getKejadianFields, getPenangananFields } from "@/lib/laporan/definitions";
import { validasiJawaban } from "@/lib/laporan/validasi-jawaban";

const banjir = getKejadianFields("banjir");

describe("computeUrgency menghitung tiap field sekali (B8)", () => {
  it("larik berulang untuk select tunggal tidak menggelembungkan skor", () => {
    const jujur = computeUrgency("banjir", { kondisi_listrik: "mati_total" });
    assert.equal(jujur, 3);
    assert.ok(computeUrgency("banjir", { kondisi_listrik: Array(100).fill("mati_total") }) <= jujur);
  });

  it("pilihan multiselect yang berulang dihitung sekali", () => {
    const sekali = computeUrgency("banjir", { ada_korban: ["luka"] });
    assert.equal(computeUrgency("banjir", { ada_korban: Array(50).fill("luka") }), sekali);
  });
});

describe("validasiJawaban terhadap form_definitions (B8)", () => {
  it("menerima jawaban sah dan membuang kunci yang tidak dikenal", () => {
    const r = validasiJawaban(banjir, { kondisi_listrik: "mati_total", kunci_liar: "x", addendum: "  catatan  " }, "kejadian");
    assert.equal(r.ok, true);
    if (r.ok) {
      assert.deepEqual(r.jawaban, { kondisi_listrik: "mati_total", addendum: "catatan" });
    }
  });

  it("menolak larik untuk select, opsi tak dikenal, pilihan berulang, dan max_select", () => {
    assert.equal(validasiJawaban(banjir, { kondisi_listrik: ["mati_total", "mati_total"] }, "kejadian").ok, false);
    assert.equal(validasiJawaban(banjir, { kondisi_listrik: "listrik_palsu" }, "kejadian").ok, false);
    assert.equal(validasiJawaban(banjir, { ada_korban: ["luka", "luka"] }, "kejadian").ok, false);
    const kebutuhan = banjir.find((f) => f.field_key === "kebutuhan_mendesak")!;
    const empat = (kebutuhan.opsi ?? []).slice(0, 4).map((o) => o.value);
    assert.equal(empat.length, 4);
    const r = validasiJawaban(banjir, { kebutuhan_mendesak: empat }, "kejadian");
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.pesan, /paling banyak 3/);
  });

  it("membatasi teks dan path berkas", () => {
    assert.equal(validasiJawaban(banjir, { addendum: "x".repeat(6000) }, "kejadian").ok, false);
    assert.equal(validasiJawaban(banjir, { foto: ["../../rahasia"] }, "kejadian").ok, false);
    assert.equal(validasiJawaban(banjir, { foto: ["kejadian/foto/abc.jpg"] }, "kejadian").ok, true);
    // Path terikat ke tipe dan field: folder lain dan karantina video ditolak (review #189).
    const uuid = "0f8fad5b-d9cb-469f-a165-70867728950e";
    assert.equal(validasiJawaban(banjir, { video: [`kejadian/video/${uuid}.mp4`] }, "kejadian").ok, true);
    assert.equal(validasiJawaban(banjir, { video: [`kejadian/video-masuk/${uuid}.mp4`] }, "kejadian").ok, false);
    assert.equal(validasiJawaban(banjir, { video: [`kejadian/foto/${uuid}.jpg`] }, "kejadian").ok, false);
    assert.equal(validasiJawaban(banjir, { foto: [`penanganan/foto/${uuid}.jpg`] }, "kejadian").ok, false);
    assert.equal(validasiJawaban(banjir, { foto: ["kejadian/foto/sub/x.jpg"] }, "kejadian").ok, false);
  });

  it("laporan tanpa jawaban wajib tetap diterima (laporan darurat tidak dibuang)", () => {
    assert.equal(validasiJawaban(banjir, {}, "kejadian").ok, true);
  });

  it("deskripsi penanganan mengikuti min_length", () => {
    const r = validasiJawaban(getPenangananFields(), { deskripsi_penanganan: "terlalu pendek" }, "penanganan");
    assert.equal(r.ok, false);
  });
});
