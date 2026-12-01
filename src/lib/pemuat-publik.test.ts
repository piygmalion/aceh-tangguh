// Pemuat data publik yang membaca Supabase lalu jatuh ke fixture: publikasi,
// kegiatan, IRBI, FAQ panduan, status fallback, dan FIRMS.
import { siapkan, urlModul } from "@/test/route";
import { fixture, pasangFetch } from "@/test/fetch-palsu";
import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";

mock.module("next/cache", {
  namedExports: { unstable_cache: (fn: (...a: unknown[]) => unknown) => fn, revalidateTag: () => {}, revalidatePath: () => {} },
});

const GALAT = { code: "57014", message: "timeout" };

describe("publikasi", () => {
  const modul = () => import(urlModul("src/lib/publikasi.ts")) as Promise<typeof import("./publikasi")>;
  const PUB = (slug: string, tanggal: string, tags: string[]) => ({
    slug,
    title: `Judul ${slug}`,
    description: null,
    published_at: tanggal,
    tags,
    payload: { url: `https://contoh.invalid/${slug}`, html_content: "<p>berat</p>", author: { name: "Uji" } },
  });

  it("dari Supabase: terurut terbaru, tanpa kolom berat, tag unik terurut", async () => {
    const { getPublikasiList, getPublikasiBySlug } = await modul();
    siapkan({
      db: {
        publikasi_meta: [{ id: 1, payload: { judul: "Publikasi", total_publikasi: 99 } }],
        publikasi: [PUB("lama", "2026-01-01", ["banjir", "aceh"]), PUB("baru", "2026-11-01", ["aceh"])],
      },
    });
    const daftar = await getPublikasiList();
    assert.equal(daftar.source, "supabase");
    assert.deepEqual(daftar.publikasi.map((p) => p.slug), ["baru", "lama"]);
    assert.ok(!("html_content" in daftar.publikasi[0]));
    assert.deepEqual(daftar.tags, ["aceh", "banjir"]);
    assert.equal(daftar.metadata.total_publikasi, 2, "total dari baris, bukan meta");
    assert.equal((await getPublikasiBySlug("baru"))?.item.html_content, "<p>berat</p>");
    assert.equal(await getPublikasiBySlug("tidak-ada"), null);
  });

  it("tabel kosong atau galat: fixture", async () => {
    const { getPublikasiList } = await modul();
    siapkan();
    assert.equal((await getPublikasiList()).source, "fixture");
    siapkan({ db: { publikasi: [PUB("a", "2026-01-01", [])] }, opsi: { galat: { "publikasi_meta:select": GALAT } } });
    const r = await getPublikasiList();
    assert.equal(r.source, "fixture");
    assert.ok(r.publikasi.length > 0);
  });
});

describe("publikasi kegiatan", () => {
  const modul = () => import(urlModul("src/lib/publikasi-kegiatan.ts")) as Promise<typeof import("./publikasi-kegiatan")>;

  it("dari Supabase: baris dipetakan, foto tanpa url dibuang", async () => {
    const { getPublikasiKegiatanList } = await modul();
    siapkan({
      db: {
        publikasi_kegiatan: [
          { id: "k1", judul: "Latihan", tanggal_publikasi: "2026-11-02", kabupaten: ["Aceh Besar"], photos: [{ url: "https://f.invalid/1.jpg" }, { peran: "tanpa-url" }], jumlah_foto: null },
          { id: "k2", judul: "Rapat", tanggal_publikasi: "2026-11-01", kabupaten: null, photos: null },
        ],
      },
    });
    const r = await getPublikasiKegiatanList();
    assert.equal(r.source, "supabase");
    assert.equal(r.total, 2);
    assert.equal(r.kegiatan[0].photos.length, 1);
    assert.equal(r.kegiatan[0].jumlah_foto, 0);
    assert.ok(r.kegiatan[0].sumber, "sumber bawaan hilang");
  });

  it("galat: fixture", async () => {
    const { getPublikasiKegiatanList } = await modul();
    siapkan({ opsi: { galat: { "publikasi_kegiatan:select": GALAT } } });
    assert.equal((await getPublikasiKegiatanList()).source, "fixture");
  });

  it("urutan slideshow: tanggal terbaru, lalu id", async () => {
    const { selectSlideshow } = await modul();
    const item = (id: string, t: string) => ({ id, tanggal_publikasi: t }) as never;
    assert.deepEqual(
      selectSlideshow([item("a", "2026-01-01"), item("c", "2026-02-01"), item("b", "2026-02-01")], 2).map((x: { id: string }) => x.id),
      ["c", "b"],
    );
  });
});

describe("IRBI", () => {
  const modul = () => import(urlModul("src/lib/irbi.ts")) as Promise<typeof import("./irbi")>;

  it("dokumen Supabase dipakai bila ada", async () => {
    const { loadIrbi } = await modul();
    siapkan({ db: { irbi_documents: [{ key: "irbi-2025", payload: { metadata: { tahun: 2025 }, kabupaten_kota: [{ kabupaten_kota: "Aceh Besar" }] } }] } });
    const r = await loadIrbi();
    assert.equal(r.source, "supabase");
    assert.equal(r.kabupaten_kota.length, 1);
  });

  it("dokumen kosong: fixture, lalu skor area_feature_meta ditimpakan", async () => {
    const { loadIrbi, loadIrbiFixture } = await modul();
    const fx = await loadIrbiFixture();
    const kab = String(fx.kabupaten_kota[0].kabupaten_kota);
    siapkan({ db: { irbi_documents: [{ key: "irbi-2025", payload: { kabupaten_kota: [] } }], area_feature_meta: [{ id: "x", name: kab, kabupaten: null, layer_key: "irbi2025", properties: { skor_baru: 1 } }] } });
    const r = await loadIrbi();
    assert.equal(r.source, "supabase+fixture");
    assert.equal(r.kabupaten_kota.length, fx.kabupaten_kota.length);
    assert.equal(r.kabupaten_kota[0].skor_baru, 1);
  });

  it("tanpa meta: fixture murni", async () => {
    const { loadIrbi } = await modul();
    siapkan();
    assert.equal((await loadIrbi()).source, "fixture");
  });
});

describe("FAQ panduan dari CMS", () => {
  const modul = () => import(urlModul("src/lib/panduan/faq-cms.ts")) as Promise<typeof import("./panduan/faq-cms")>;

  it("hanya baris terbit dan sah yang masuk katalog", async () => {
    const { loadPublishedFaqCms, loadGuideFaqCatalog } = await modul();
    const sah = { id: "f1", pola: "cara lapor banjir", intent: "lapor", body_id: "Buka halaman lapor.", body_en: "Open the report page.", href: "/lapor", hash: null, label_key: "lapor", urutan: 1, published: true };
    siapkan({
      db: {
        panduan_faq: [
          sah,
          { ...sah, id: "f2", published: false },
          { ...sah, id: "f3", href: "https://situs-lain.invalid" },
        ],
      },
    });
    const cms = await loadPublishedFaqCms();
    assert.deepEqual(cms.map((f) => f.id), ["f1"]);
    const katalog = await loadGuideFaqCatalog();
    assert.ok(katalog.some((f) => f.id === "f1"));
  });

  it("galat CMS: katalog statis tetap ada", async () => {
    const { loadPublishedFaqCms, loadGuideFaqCatalog } = await modul();
    siapkan({ opsi: { galat: { "panduan_faq:select": GALAT } } });
    assert.deepEqual(await loadPublishedFaqCms(), []);
    assert.ok((await loadGuideFaqCatalog()).length > 0);
  });
});

describe("status fallback fixture", () => {
  const modul = () => import(urlModul("src/lib/data-health.ts"));
  it("fixture bila kejadian_bencana kosong atau galat, live bila ada baris", async () => {
    const { isServingFixtureFallback } = await modul();
    siapkan();
    assert.equal(await isServingFixtureFallback(), true);
    siapkan({ db: { kejadian_bencana: [{ id: "a" }] } });
    assert.equal(await isServingFixtureFallback(), false);
    siapkan({ db: { kejadian_bencana: [{ id: "a" }] }, opsi: { galat: { "kejadian_bencana:select": GALAT } } });
    assert.equal(await isServingFixtureFallback(), true);
  });
});

describe("FIRMS (getFirmsHotspots)", () => {
  const modul = () => import(urlModul("src/lib/nasa-nrt/load.ts"));
  let pulihkan: (() => void) | null = null;
  afterEach(() => {
    pulihkan?.();
    pulihkan = null;
    delete process.env.FIRMS_MAP_KEY;
  });

  it("tanpa kunci: tidak terkonfigurasi, tanpa memanggil NASA", async () => {
    const { getFirmsHotspots } = await modul();
    const f = pasangFetch([]);
    pulihkan = f.pulihkan;
    const r = await getFirmsHotspots();
    assert.equal(r.body.metadata.status, "unconfigured");
    assert.ok(r.status >= 500);
    assert.equal(f.diminta.length, 0);
  });

  it("dengan kunci: titik Aceh; sumber gagal: upstream tanpa titik", async () => {
    const { getFirmsHotspots } = await modul();
    process.env.FIRMS_MAP_KEY = "kunci-uji";
    let f = pasangFetch([{ cocok: "firms.modaps", body: fixture("firms-viirs-snpp.csv") }]);
    pulihkan = f.pulihkan;
    const ok = await getFirmsHotspots();
    assert.equal(ok.status, 200);
    assert.equal(ok.body.features.length, 1);
    f.pulihkan();
    f = pasangFetch([{ cocok: "firms.modaps", status: 503, body: "down" }]);
    pulihkan = f.pulihkan;
    const gagal = await getFirmsHotspots();
    assert.equal(gagal.body.metadata.status, "upstream");
    assert.equal(gagal.body.features.length, 0);
  });
});

