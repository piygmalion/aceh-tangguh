import assert from "node:assert/strict";
import test from "node:test";
import { dampakToAmbang, rekapStatis, rollupDampakFields, totalLahanHa } from "@/lib/sik/juklak";

test("lahan_ha tetap kategori Lahan; total untuk DIBI di lahan_total_ha", () => {
  const rolled = rollupDampakFields({ sawah_ha: 2, lahan_ha: 0, kebun_ha: 1.5, hutan_ha: null, kolam_ha: 0.5 });
  assert.equal(rolled.lahan_total_ha, 4);
  assert.equal("lahan_ha" in rolled, false, "rollup tidak boleh menimpa kategori lahan_ha");
});

test("totalLahanHa menjumlah semua kategori, kosong dihitung 0", () => {
  assert.equal(totalLahanHa({ sawah_ha: 2, lahan_ha: 3 }), 5);
  assert.equal(totalLahanHa({}), 0);
});

test("ambang bencana dan rekap statis memakai total semua lahan", () => {
  const snapshot = {
    tanggal: "2026-11-30",
    meninggal: 0, hilang: 0, luka_berat: 0, luka_ringan: 0, mengungsi: 0, menderita: 0,
    rumah_rb: 0, rumah_rs: 0, rumah_rr: 0, rumah_terendam: 0, kerugian_rumah_rp: null,
    faskes: 0, pendidikan: 0, ibadah: 0, kantor: 0, pasar: 0, kerugian_pelayanan_rp: null,
    sapras: 0, kerugian_sapras_rp: null, lahan_ha: null, toko: 0, pabrik: 0,
    kerugian_ekonomi_rp: null, sawah_ha: 0.6, kebun_ha: 0.6,
  };
  // Kategori Lahan kosong, tetapi sawah + kebun = 1,2 Ha tetap melewati ambang 1 Ha.
  assert.equal(dampakToAmbang(snapshot).lahanHa, 1.2);
  const rekap = rekapStatis([snapshot]);
  assert.equal(rekap?.lahan_ha, null);
  assert.equal(rekap?.lahan_total_ha, 1.2);
});
