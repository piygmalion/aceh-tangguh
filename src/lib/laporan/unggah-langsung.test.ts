import assert from "node:assert/strict";
import { test } from "node:test";
import {
  pathKarantinaVideo,
  pathVideoLangsungValid,
  pathVideoTerverifikasi,
  periksaPermintaanUnggahLangsung,
} from "./unggah-langsung";

test("permintaan unggah langsung hanya untuk video laporan sampai 10 MB", () => {
  const ok = periksaPermintaanUnggahLangsung({
    laporan_tipe: "kejadian",
    field_key: "video",
    size: 8 * 1024 * 1024,
    mime: "video/mp4",
  });
  assert.deepEqual(ok, { ok: true, laporanTipe: "kejadian", ext: "mp4", mime: "video/mp4" });

  const mov = periksaPermintaanUnggahLangsung({ laporan_tipe: "penanganan", field_key: "video", size: 5e6, mime: "video/quicktime" });
  assert.equal(mov.ok && mov.ext, "mov");

  assert.equal(periksaPermintaanUnggahLangsung({ laporan_tipe: "kejadian", field_key: "foto", size: 5e6, mime: "video/mp4" }).ok, false);
  assert.equal(periksaPermintaanUnggahLangsung({ laporan_tipe: "../x", field_key: "video", size: 5e6, mime: "video/mp4" }).ok, false);
  assert.equal(periksaPermintaanUnggahLangsung({ laporan_tipe: "kejadian", field_key: "video", size: 5e6, mime: "text/html" }).ok, false);
  assert.equal(periksaPermintaanUnggahLangsung({ laporan_tipe: "kejadian", field_key: "video", size: 11 * 1024 * 1024, mime: "video/mp4" }).ok, false);
  assert.equal(periksaPermintaanUnggahLangsung({ laporan_tipe: "kejadian", field_key: "video", size: 0, mime: "video/mp4" }).ok, false);
  assert.equal(periksaPermintaanUnggahLangsung(null).ok, false);
});

test("path periksa harus path karantina yang dibuat server", () => {
  const nama = "0f8fad5b-d9cb-469f-a165-70867728950e";
  assert.equal(pathKarantinaVideo("kejadian", `${nama}.mp4`), `kejadian/video-masuk/${nama}.mp4`);
  assert.equal(pathVideoLangsungValid(`kejadian/video-masuk/${nama}.mp4`), true);
  assert.equal(pathVideoLangsungValid(`penanganan/video-masuk/${nama}.mov`), true);
  // Path akhir tidak bisa "diperiksa ulang" untuk dipindah atau dihapus.
  assert.equal(pathVideoLangsungValid(`kejadian/video/${nama}.mp4`), false);
  assert.equal(pathVideoLangsungValid(`kejadian/foto/${nama}.mp4`), false);
  assert.equal(pathVideoLangsungValid("kejadian/video-masuk/../foto/x.mp4"), false);
  assert.equal(pathVideoLangsungValid("kejadian/video-masuk/abc.mp4"), false);
  assert.equal(pathVideoLangsungValid(42), false);
});

test("video lolos periksa dipindah dari karantina ke folder video", () => {
  const nama = "0f8fad5b-d9cb-469f-a165-70867728950e.mov";
  assert.equal(pathVideoTerverifikasi(`penanganan/video-masuk/${nama}`), `penanganan/video/${nama}`);
  assert.throws(() => pathVideoTerverifikasi(`penanganan/video/${nama}`));
});
