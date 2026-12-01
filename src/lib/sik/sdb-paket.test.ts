// Paket SDB untuk walidata: angka Lampiran I harus mengikuti aturan juklak
// (meninggal = nominal terakhir, mengungsi = puncak) dan rekap statis dipakai
// apa adanya untuk kejadian fase statis.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { KejadianDampakRow, KejadianOperasiRow, PengungsianKajiRow } from "@/lib/sik/db-tables";
import { bangunSdbPaket, LAMPIRAN_II_META } from "./sdb-paket";
import { rekapStatis } from "./juklak";
import { snapshotFromDampak } from "./kejadian-write";

const NOL = {
  meninggal: 0, hilang: 0, luka_berat: 0, luka_ringan: 0, mengungsi: 0, menderita: 0,
  rumah_rb: 0, rumah_rs: 0, rumah_rr: 0, rumah_terendam: 0, kerugian_rumah_rp: null,
  faskes: 0, pendidikan: 0, ibadah: 0, kantor: 0, pasar: 0, kerugian_pelayanan_rp: null,
  sapras: 0, kerugian_sapras_rp: null, lahan_ha: null, toko: 0, pabrik: 0, kerugian_ekonomi_rp: null,
  korban_terpilah: null, kerugian_rinci: null,
};
const dampak = (tanggal: string, isi: Record<string, unknown>) =>
  ({ id: `d-${tanggal}`, kejadian_id: "k1", ...NOL, tanggal, ...isi }) as unknown as KejadianDampakRow;

const KEJADIAN = {
  id: "k1",
  nomor: "KJ-UJI-1",
  kib: null,
  kib_index: null,
  kib_sumber: null,
  kode_kabupaten_kib: null,
  kode_kabupaten: "11.06",
  kode_kecamatan: null,
  kode_desa_kelurahan: null,
  kode_jenis: null,
  jenis_bencana: "banjir",
  nama_kejadian: "Banjir uji",
  tarikh: "2026-08-30",
  waktu_kejadian: "2026-08-30T03:00:00Z",
  fase_data: "dinamis",
  is_bencana: true,
  kondisi_mutakhir: "kondisi kejadian",
  upaya_penanganan: "upaya kejadian",
  rekap_statis: null,
} as unknown as KejadianOperasiRow;

const DAMPAK = [
  dampak("2026-08-30", { meninggal: 1, mengungsi: 80, rumah_rb: 1 }),
  dampak("2026-08-31", { meninggal: 2, hilang: 1, mengungsi: 40, rumah_rb: 3, rumah_terendam: 2 }),
];

describe("bangunSdbPaket", () => {
  it("Lampiran I mengikuti aturan juklak dari laporan dampak harian", () => {
    const p = bangunSdbPaket({ kejadian: KEJADIAN, dampak: DAMPAK, kaji: [], tempat: [] });
    assert.equal(p.lampiran_i.manusia.meninggal, 2, "meninggal = nominal terakhir");
    assert.equal(p.lampiran_i.manusia.hilang, 1);
    assert.equal(p.lampiran_i.manusia.mengungsi, 80, "mengungsi = puncak");
    assert.equal(p.lampiran_i.rumah.rb, 3);
    assert.equal(p.lampiran_i.rumah.terendam, 2);
    assert.equal(p.identitas.nomor, "KJ-UJI-1");
    assert.deepEqual(p.lampiran_ii, LAMPIRAN_II_META);
    assert.match(p.catatan, /Tidak ada POST/);
  });

  it("urutan baris dampak tidak memengaruhi hasil", () => {
    const a = bangunSdbPaket({ kejadian: KEJADIAN, dampak: DAMPAK, kaji: [], tempat: [] });
    const b = bangunSdbPaket({ kejadian: KEJADIAN, dampak: [...DAMPAK].reverse(), kaji: [], tempat: [] });
    assert.deepEqual(a.lampiran_i, b.lampiran_i);
  });

  it("fase statis memakai rekap_statis tersimpan, bukan menghitung ulang dari dampak", () => {
    const rekap = rekapStatis([snapshotFromDampak(dampak("2026-08-29", { meninggal: 7, mengungsi: 5 }))]);
    const p = bangunSdbPaket({
      kejadian: { ...KEJADIAN, fase_data: "statis", rekap_statis: rekap } as unknown as KejadianOperasiRow,
      dampak: DAMPAK,
      kaji: [],
      tempat: [],
    });
    assert.equal(p.lampiran_i.manusia.meninggal, 7);
    assert.equal(p.lampiran_i.manusia.mengungsi, 5);
  });

  it("fase statis dengan rekap rusak jatuh ke laporan dampak", () => {
    const p = bangunSdbPaket({
      kejadian: { ...KEJADIAN, fase_data: "statis", rekap_statis: { rusak: true } } as unknown as KejadianOperasiRow,
      dampak: DAMPAK,
      kaji: [],
      tempat: [],
    });
    assert.equal(p.lampiran_i.manusia.meninggal, 2);
  });

  it("tanpa laporan dampak: angka korban, rumah, dan pelayanan 'belum ada data', bukan 0", () => {
    const p = bangunSdbPaket({ kejadian: KEJADIAN, dampak: [], kaji: [], tempat: [] });
    assert.equal(p.lampiran_i.status_data, "belum_ada_data");
    assert.match(String(p.lampiran_i.keterangan_data), /Belum ada data/);
    const { korban_terpilah, ...manusia } = p.lampiran_i.manusia;
    assert.ok(Object.values(manusia).every((v) => v === null), JSON.stringify(manusia));
    assert.equal(korban_terpilah, null);
    assert.ok(Object.values(p.lampiran_i.rumah).every((v) => v === null));
    assert.equal(p.lampiran_i.pelayanan.faskes.rb, null);
    assert.ok(Object.values(p.lampiran_i.ekonomi.kerugian_rinci).every((v) => (v as { juta: unknown }).juta === null));
    // Tidak ada 0 sama sekali di Lampiran I bila belum ada laporan.
    assert.ok(!/:0[,}]/.test(JSON.stringify(p.lampiran_i)), "masih ada angka 0");
  });

  it("dengan laporan dampak: status 'ada', nilai nol yang dilaporkan tetap 0", () => {
    const p = bangunSdbPaket({ kejadian: KEJADIAN, dampak: DAMPAK, kaji: [], tempat: [] });
    assert.equal(p.lampiran_i.status_data, "ada");
    assert.ok(!("keterangan_data" in p.lampiran_i));
    assert.equal(p.lampiran_i.manusia.luka, 0);
    assert.equal(p.lampiran_i.pelayanan.faskes.rb, 0);
    assert.ok(p.lampiran_i.manusia.korban_terpilah);
  });

  it("tanpa rekap: kondisi dan upaya diambil dari kejadian, angka ekonomi tetap null", () => {
    const p = bangunSdbPaket({ kejadian: KEJADIAN, dampak: [], kaji: [], tempat: [] });
    assert.equal(p.lampiran_i.kejadian.kondisi_mutakhir, "kondisi kejadian");
    assert.equal(p.lampiran_i.kejadian.upaya_penanganan, "upaya kejadian");
    assert.equal(p.lampiran_i.ekonomi.kerugian_ekonomi_rp, null);
    assert.equal(p.lampiran_i.ekonomi.lahan_total_ha, null);
    assert.equal(p.lampiran_i.kebutuhan.dana_juta, null);
  });

  it("kaji pengungsian membawa nama pos dan label kelompok umur", () => {
    const kaji = [
      { id: "kj1", kejadian_id: "k1", tempat_pengungsian_id: "t1", tanggal: "2026-08-31", jumlah_kk: 12, jiwa: null, rentan: null, air_sanitasi: null },
      { id: "kj2", kejadian_id: "k1", tempat_pengungsian_id: "t-hilang", tanggal: "2026-08-31", jumlah_kk: 1, jiwa: null, rentan: null, air_sanitasi: null },
    ] as unknown as PengungsianKajiRow[];
    const p = bangunSdbPaket({ kejadian: KEJADIAN, dampak: DAMPAK, kaji, tempat: [{ id: "t1", nama: "Meunasah Uji" }] });
    assert.equal(p.pengungsi_juklak_9.kaji[0].nama_pos, "Meunasah Uji");
    assert.equal(p.pengungsi_juklak_9.kaji[1].nama_pos, null);
    for (const band of Object.values(p.pengungsi_juklak_9.kaji[0].jiwa) as Array<{ label: string }>) {
      assert.ok(band.label);
    }
  });
});
