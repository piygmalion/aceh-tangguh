import { baca, keadaan, permintaan, siapkan, urlModul } from "@/test/route";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const route = () => import(urlModul("src/app/api/sik/kejadian/[id]/pengungsian-kaji/route.ts"));

const K = "11111111-1111-4111-8111-111111111111";
const K_LAIN = "11111111-1111-4111-8111-222222222222";
const T = "22222222-2222-4222-8222-222222222222";
const NOL = Object.fromEntries(
  ["luka_berat", "luka_ringan", "hilang", "menderita", "rumah_rs", "rumah_rr", "rumah_terendam", "faskes", "pendidikan", "ibadah", "kantor", "pasar", "sapras", "toko", "pabrik"].map((k) => [k, 0]),
);

const dbAwal = () => ({
  kejadian_operasi: [
    { id: K, kode_kabupaten: "1106", kabupaten: "Aceh Besar", fase_data: "dinamis", status_darurat: false, permintaan_bantuan_nasional: false, is_bencana: true },
    { id: K_LAIN, kode_kabupaten: "1101", kabupaten: "Aceh Selatan", fase_data: "dinamis", is_bencana: true },
  ],
  tempat_pengungsian: [{ id: T, nama: "Meunasah", kode_kabupaten: "1106", kabupaten: "Aceh Besar" }],
  kejadian_dampak: [
    { ...NOL, id: "d1", kejadian_id: K, tanggal: "2026-12-01", meninggal: 3, rumah_rb: 40, mengungsi: 10, korban_terpilah: {}, kerugian_rinci: {}, created_at: "2026-12-01T05:00:00Z" },
  ],
  pengungsian_kaji: [],
});

const KAJI = { tempat_pengungsian_id: T, tanggal: "2026-12-02", jumlah_kk: 2, jiwa: { dewasa: { L: 3, P: 3 } } };
const url = (id: string) => `/api/sik/kejadian/${id}/pengungsian-kaji`;

describe("POST /api/sik/kejadian/[id]/pengungsian-kaji", () => {
  it("401, 403 (peran/kab lain), 400 payload buruk", async () => {
    const { POST } = await route();
    siapkan({ sebagai: "anon", db: dbAwal() });
    assert.equal((await POST(permintaan(url(K), { body: KAJI }), { params: { id: K } })).status, 401);
    siapkan({ sebagai: "admin_desa", db: dbAwal() });
    assert.equal((await POST(permintaan(url(K), { body: KAJI }), { params: { id: K } })).status, 403);
    siapkan({ sebagai: "kab_besar", db: dbAwal() });
    assert.equal((await POST(permintaan(url(K_LAIN), { body: KAJI }), { params: { id: K_LAIN } })).status, 403);
    siapkan({ sebagai: "kab_besar", db: dbAwal() });
    assert.equal((await POST(permintaan(url(K), { body: { tanggal: "kemarin" } }), { params: { id: K } })).status, 400);
    assert.equal(keadaan.db.pengungsian_kaji.length, 0);
  });

  it("kaji tanggal baru tidak menolkan korban dan rumah rusak di snapshot dampak (A1)", async () => {
    const { POST } = await route();
    siapkan({ sebagai: "admin_provinsi", db: dbAwal() });
    const { status, json } = await baca(await POST(permintaan(url(K), { body: KAJI }), { params: { id: K } }));
    assert.ok(status < 300, `status ${status}: ${JSON.stringify(json)}`);
    // Baris baru memakai default 0 dari DB untuk kolom yang tidak diisi.
    for (const r of keadaan.db.kejadian_dampak) for (const k of ["meninggal", "rumah_rb", ...Object.keys(NOL)]) r[k] ??= 0;
    const { buildRekapStatis } = await import(urlModul("src/lib/sik/kejadian-write.ts"));
    const rekap = await buildRekapStatis(keadaan.klien as never, K);
    assert.equal(rekap?.meninggal, 3);
    assert.equal(rekap?.rumah_rb, 40);
  });
});
