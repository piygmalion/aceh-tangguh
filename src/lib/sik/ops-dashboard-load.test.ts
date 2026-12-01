// Dasbor operasi menghitung baris di banyak tabel. Setiap hitungan menelan
// galat menjadi 0, jadi kolom yang salah nama tidak terlihat di layar. Tes ini
// memastikan tidak ada query yang galat terhadap skema nyata, dan cakupan
// kab/desa membatasi angka.
import { keadaan, siapkan, urlModul } from "@/test/route";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { AdminProfile } from "@/lib/auth/types";

const modul = () => import(urlModul("src/lib/sik/ops-dashboard-load.ts")) as Promise<typeof import("./ops-dashboard-load")>;

function profil(role: string, isi: Partial<AdminProfile> = {}): AdminProfile {
  return {
    userId: "u", email: null, role: role as AdminProfile["role"], displayName: null, createdAt: "2026-01-01T00:00:00Z",
    kodeKabupaten: null, kabupaten: null, kodeKecamatan: null, kecamatan: null, kodeDesaKelurahan: null, desa: null, ...isi,
  };
}

const BESAR = { kode_kabupaten: "1106", kabupaten: "Aceh Besar" };
const SELATAN = { kode_kabupaten: "1101", kabupaten: "Aceh Selatan" };

function dbLengkap() {
  const dua = <T extends object>(isi: (kab: typeof BESAR, i: number) => T) => [isi(BESAR, 1), isi(SELATAN, 2)];
  return {
    laporan_kejadian: [
      { id: "l1", nomor_laporan: "L-1", jenis_bencana: "banjir", status: "submitted", kabupaten_kota: "Aceh Besar", submitted_at: "2026-11-30T01:00:00Z" },
      { id: "l2", nomor_laporan: "L-2", jenis_bencana: "banjir", status: "approved", kabupaten_kota: "Aceh Selatan", submitted_at: "2026-11-29T01:00:00Z" },
    ],
    laporan_penanganan: [{ id: "p1", status: "submitted", kabupaten_kota: "Aceh Besar" }],
    kejadian_operasi: dua((k, i) => ({ id: `k${i}`, nama_kejadian: `Kejadian ${i}`, jenis_bencana: "banjir", status: "aktif", status_darurat: i === 1, waktu_kejadian: `2026-11-2${i}T00:00:00Z`, ...k })),
    overlay_calon_kejadian: dua((k, i) => ({ id: `c${i}`, nama_sinyal: `Sinyal ${i}`, status: "draf", waktu_sinyal: "2026-11-30T00:00:00Z", created_at: "2026-11-30T00:00:00Z", ...k })),
    personil: dua((k, i) => ({ id: `pe${i}`, nama: `Personil ${i}`, status: "siaga", created_at: "2026-11-30T00:00:00Z", ...k })),
    peralatan: dua((k, i) => ({ id: `al${i}`, nama: `Alat ${i}`, kondisi: "baik", created_at: "2026-11-30T00:00:00Z", ...k })),
    kebutuhan_dasar: dua((k, i) => ({ id: `kb${i}`, ...k })),
    distribusi_personil: [{ id: "dp1", kejadian_id: "k1" }, { id: "dp2", kejadian_id: "k2" }],
    distribusi_peralatan: [{ id: "da1", kejadian_id: "k1" }],
    distribusi_kebutuhan: [{ id: "dk1", kejadian_id: "k2" }],
    destana_si: [{ kode_desa_kelurahan: "1106012001" }, { kode_desa_kelurahan: "1101010001" }],
    destana_aktivitas: [
      { id: "da1", kode_desa_kelurahan: "1106012001", kode_aktivitas: "A1", status: "selesai", updated_at: "2026-11-30T00:00:00Z" },
      { id: "da2", kode_desa_kelurahan: "1101010001", kode_aktivitas: "A1", status: "proses", updated_at: "2026-11-30T00:00:00Z" },
    ],
    pkd_tugas: [{ id: "t1", kode_desa_kelurahan: "1106012001", status: "final" }],
    rehab_kebutuhan: dua((k, i) => ({ id: `rk${i}`, sektor: "Perumahan", subsektor: "Rumah", created_at: "2026-11-30T00:00:00Z", ...k })),
    rehab_monitoring: [{ id: "rm1", kebutuhan_id: "rk1" }, { id: "rm2", kebutuhan_id: "rk2" }],
    rehab_penerima: [{ id: "rp1", kebutuhan_id: "rk1" }],
    disabilitas_agregat: dua((k, i) => ({ id: `dis${i}`, ...k })),
    nomor_penting: [{ id: "n1" }],
    pelatihan: [{ id: "pl1" }],
    permintaan_pelatihan: [{ id: "pp1" }],
    instansi: dua((k, i) => ({ id: `in${i}`, ...k })),
    tempat_pengungsian: dua((k, i) => ({ id: `tp${i}`, ...k })),
    daily_brief_subscribers: [{ id: "s1", status: "active" }, { id: "s2", status: "unsubscribed" }],
    daily_briefs: [{ id: "b1" }],
  };
}

const galatQuery = () => keadaan.klien.panggilan.filter((p) => p.galat).map((p) => `${p.jenis}: ${p.galat?.message}`);
const volume = (v: { feeds: Array<{ id: string; volume: number }> }, id: string) => v.feeds.find((f) => f.id === id)?.volume;

describe("loadOpsDashboardView", () => {
  it("super admin: semua query cocok dengan skema dan semua modul terisi", async () => {
    const { loadOpsDashboardView } = await modul();
    siapkan({ db: dbLengkap() });
    const v = await loadOpsDashboardView(keadaan.klien as never, profil("super_admin"));
    assert.deepEqual(galatQuery(), []);
    for (const f of v.feeds) assert.ok(f.volume > 0, `modul ${f.id} kosong`);
    assert.equal(volume(v, "moderasi"), 3);
    assert.ok(v.recent.some((r) => r.module === "rehab" && r.title === "Perumahan · Rumah"), "aktivitas rehab hilang");
    assert.ok(v.recent.length > 0 && v.recent.length <= 12);
    const waktu = v.recent.map((r) => r.when);
    assert.deepEqual(waktu, [...waktu].sort().reverse(), "aktivitas terbaru tidak terurut");
  });

  it("admin kab hanya menghitung kabupatennya", async () => {
    const { loadOpsDashboardView } = await modul();
    siapkan({ db: dbLengkap() });
    const semua = await loadOpsDashboardView(keadaan.klien as never, profil("super_admin"));
    siapkan({ db: dbLengkap() });
    const kab = await loadOpsDashboardView(keadaan.klien as never, profil("admin_kabkota", { kodeKabupaten: "1106", kabupaten: "Aceh Besar" }));
    assert.deepEqual(galatQuery(), []);
    for (const f of kab.feeds) {
      const total = volume(semua, f.id) ?? 0;
      assert.ok(f.volume < total || total === 0 || f.id === "publikCms" || f.id === "dailyBrief", `modul ${f.id}: kab ${f.volume} vs semua ${total}`);
    }
    assert.ok(!kab.recent.some((r) => JSON.stringify(r).includes("Aceh Selatan")), "baris kab lain muncul");
  });

  it("admin kab tanpa kode katalog tidak melihat destana semua desa", async () => {
    const { loadOpsDashboardView } = await modul();
    siapkan({ db: dbLengkap() });
    const v = await loadOpsDashboardView(keadaan.klien as never, profil("admin_kabkota", { kabupaten: "Kab Tidak Dikenal" }));
    const destana = v.feeds.find((f) => f.id === "destana");
    assert.ok(!destana || destana.volume === 0, `destana ${destana?.volume}`);
  });

  it("galat query tidak menjatuhkan dasbor", async () => {
    const { loadOpsDashboardView } = await modul();
    siapkan({ db: dbLengkap(), opsi: { galat: { "kejadian_operasi:select": { message: "timeout" } } } });
    const v = await loadOpsDashboardView(keadaan.klien as never, profil("super_admin"));
    assert.ok(v.feeds.length > 0);
  });

  it("tampilan kosong tetap punya struktur modul", async () => {
    const { emptyOpsDashboardView } = await modul();
    const { opsAccessFromProfile } = (await import(urlModul("src/lib/sik/ops-dashboard.ts"))) as typeof import("./ops-dashboard");
    const v = emptyOpsDashboardView(opsAccessFromProfile(profil("super_admin")));
    assert.ok(v.feeds.every((f: { volume: number }) => f.volume === 0));
    assert.deepEqual(v.recent, []);
  });
});
