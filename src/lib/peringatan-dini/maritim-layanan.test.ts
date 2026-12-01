// Jalur baca peringatan gelombang: cron menyimpan buletin ke cache, lalu kartu
// beranda membacanya. Kartu harus "tidak tersedia" bila cron belum pernah
// berhasil, dan "basi" bila cache kedaluwarsa.
import { keadaan, siapkan, urlModul } from "@/test/route";
import { fixture, pasangFetch } from "@/test/fetch-palsu";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const maritim = () => import(urlModul("src/lib/peringatan-dini/maritim.ts")) as Promise<typeof import("./maritim")>;
const indeks = () => import(urlModul("src/lib/maritime-warning-index.ts")) as Promise<typeof import("@/lib/maritime-warning-index")>;
const BULETIN = "src/lib/peringatan-dini/testdata/pdgt-nasional-snippet.md";

async function isiCache() {
  const f = pasangFetch([{ cocok: "www.bmkg.go.id/cuaca/maritim/peringatan-gelombang-tinggi", body: fixture(BULETIN) }]);
  try {
    const { refreshMaritimeWarnings } = await maritim();
    const r = await refreshMaritimeWarnings();
    assert.equal(r.ok, true, r.error);
  } finally {
    f.pulihkan();
  }
}

describe("kartu peringatan gelombang dari cache", () => {
  it("setelah cron berhasil: kartu live dengan perairan Aceh dan masa berlaku buletin", async () => {
    siapkan();
    await isiCache();
    const { getMaritimPeringatan } = await maritim();
    const kartu = await getMaritimPeringatan();
    assert.equal(kartu.source, "live");
    assert.equal(kartu.empty, false);
    assert.equal(kartu.stale, false);
    assert.ok(kartu.highlights.length > 0);
    assert.ok(kartu.no_surat, "nomor surat buletin hilang");
    assert.ok(kartu.valid_from);
  });

  it("indeks per kode perairan hanya memuat baris peringatan, bukan baris status", async () => {
    siapkan();
    await isiCache();
    const { readMaritimeWarningIndex, readMaritimeWarningStatus } = await indeks();
    const idx = await readMaritimeWarningIndex();
    assert.ok(!("__status__" in idx));
    for (const baris of Object.values(idx)) assert.equal(baris.wave_cat, "Sedang");
    const status = await readMaritimeWarningStatus();
    assert.equal(status?.ok, true);
  });

  it("cron belum pernah jalan: tidak tersedia", async () => {
    siapkan();
    const { getMaritimPeringatan } = await maritim();
    assert.equal((await getMaritimPeringatan()).source, "unavailable");
  });

  it("cron terakhir gagal: tidak tersedia, walau baris lama masih ada", async () => {
    siapkan({
      db: {
        maritime_warning_cache: [
          { external_id: "__status__", wave_cat: "failed", payload: { ok: false }, fetched_at: "2026-12-01T00:00:00Z" },
          { external_id: "lama", kode: "M.01", nama: "Selat Malaka bagian utara", wave_cat: "Tinggi" },
        ],
      },
    });
    const { getMaritimPeringatan } = await maritim();
    const kartu = await getMaritimPeringatan();
    assert.equal(kartu.source, "unavailable");
    assert.equal(kartu.highlights.length, 0);
  });

  it("cache kedaluwarsa: kartu ditandai basi", async () => {
    siapkan();
    await isiCache();
    const status = keadaan.db.maritime_warning_cache.find((b) => b.external_id === "__status__");
    assert.ok(status);
    status.expires_at = "2000-01-01T00:00:00Z";
    const { getMaritimPeringatan } = await maritim();
    assert.equal((await getMaritimPeringatan()).stale, true);
  });

  it("galat baca cache: tidak tersedia", async () => {
    siapkan();
    await isiCache();
    siapkan({ db: keadaan.db, opsi: { galat: { "maritime_warning_cache:select": { code: "57014", message: "timeout" } } } });
    const { getMaritimPeringatan } = await maritim();
    assert.equal((await getMaritimPeringatan()).source, "unavailable");
  });

  it("tanpa service role, cron tetap membaca buletin tetapi tidak menulis", async () => {
    siapkan({ adaService: false });
    const f = pasangFetch([{ cocok: "peringatan-gelombang-tinggi", body: fixture(BULETIN) }]);
    try {
      const { refreshMaritimeWarnings } = await maritim();
      const r = await refreshMaritimeWarnings();
      assert.equal(r.error, "no-service-role");
      assert.equal((keadaan.db.maritime_warning_cache ?? []).length, 0);
    } finally {
      f.pulihkan();
    }
  });
});
