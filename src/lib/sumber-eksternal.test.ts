// Tes kontrak sumber data eksternal (langkah 3 strategi pengujian).
//
// Tiap sumber diuji lewat fungsi yang benar-benar memanggil fetch, dengan
// fixture di src/test/fixtures/sumber. Yang dijaga:
// - respons normal terbaca dan tersaring ke Aceh;
// - sumber gagal, 403, atau halaman tantangan Cloudflare (bahkan dengan 200)
//   dilaporkan gagal dan tidak menghapus cache lama;
// - perubahan format (kolom berganti nama) dilaporkan gagal, bukan "kosong sah";
// - jam lokal BMKG dibaca sebagai WIB.
import { keadaan, siapkan, urlModul } from "@/test/route";
import { fixture, pasangFetch, TANTANGAN_CLOUDFLARE, type Rute } from "@/test/fetch-palsu";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, it, mock } from "node:test";

// unstable_cache butuh runtime Next. Di tes, cukup panggil fungsinya langsung.
mock.module("next/cache", {
  namedExports: {
    unstable_cache: (fn: (...a: unknown[]) => unknown) => fn,
    revalidateTag: () => {},
    revalidatePath: () => {},
  },
});

const overlayLive = () => import(urlModul("src/lib/overlay-live.ts"));

let pulihkan: (() => void) | null = null;
function fetchPalsu(rute: Rute[]) {
  const f = pasangFetch(rute);
  pulihkan = f.pulihkan;
  return f;
}
afterEach(() => {
  pulihkan?.();
  pulihkan = null;
});

const json = (nama: string) => JSON.parse(fixture(nama)) as object;
const tantangan403: Omit<Rute, "cocok"> = {
  status: 403,
  body: TANTANGAN_CLOUDFLARE(),
  headers: { "cf-mitigated": "challenge" },
};
const tantangan200: Omit<Rute, "cocok"> = { status: 200, body: TANTANGAN_CLOUDFLARE() };

/** Satu baris lama di cache overlay, untuk memastikan kegagalan tidak menghapusnya. */
function barisLama(layer: string, source: string) {
  return {
    id: `${source}-lama`,
    layer_key: layer,
    source,
    external_id: `${source}-lama`,
    longitude: 95.3,
    latitude: 5.5,
    occurred_at: "2026-11-30T00:00:00.000Z",
    properties: {},
    updated_at: "2026-11-30T00:00:00.000Z",
    expires_at: "2026-11-30T02:00:00.000Z",
    created_at: "2026-11-30T00:00:00.000Z",
  };
}

const ledger = (layer: string) =>
  (keadaan.db.overlay_live_refresh ?? []).find((r) => r.layer_key === layer) as
    | { ok: boolean; feature_count: number; error: string | null }
    | undefined;

// ---------------------------------------------------------------------------
describe("BMKG prakiraan cuaca (api.bmkg.go.id)", () => {
  const ENTRY = {
    slug: "aceh-selatan",
    kabupaten_kota: "Aceh Selatan",
    kabupaten_kota_kode: "ACEH SELATAN",
    adm2: "11.01",
    adm4: "11.01.01.2001",
    latitude: 3.1629,
    longitude: 97.4354,
    is_kota: false,
  };
  const bmkg = () => import(urlModul("src/lib/weather/bmkg.ts"));
  const hasil = async (rute: Omit<Rute, "cocok">) => {
    fetchPalsu([{ cocok: "api.bmkg.go.id/publik/prakiraan-cuaca", ...rute }]);
    const { fetchBmkgForecast } = await bmkg();
    // Melempar atau null sama-sama berarti "pakai Open-Meteo"; yang dilarang adalah prakiraan palsu.
    return fetchBmkgForecast(ENTRY).catch(() => null);
  };

  it("memilih slot terdekat dengan jam lokal dibaca sebagai WIB, bukan UTC", async (t) => {
    // 05.10 UTC = 12.10 WIB. Slot terdekat: 13.00 WIB (t=26). Bila jam dibaca UTC, terpilih 07.00 (t=24).
    t.mock.method(Date, "now", () => Date.parse("2026-12-01T05:10:00Z"));
    const f = await hasil({ body: json("bmkg-prakiraan-cuaca.json") });
    assert.ok(f);
    assert.equal(f.source, "bmkg");
    assert.equal(f.current.temperature_c, 26);
    assert.equal(f.current.weather_desc_id, "Cerah Berawan");
    assert.equal(f.hourly.length, 24);
    assert.equal(f.daily.length, 3);
    assert.equal(f.daily[0].date, "2026-12-01");
    assert.equal(f.analysis_date, "2026-12-01T00:00:00");
  });

  it("403 tantangan Cloudflare: tidak ada prakiraan", async () => {
    assert.equal(await hasil(tantangan403), null);
  });

  it("tantangan Cloudflare dengan status 200: tidak ada prakiraan", async () => {
    assert.equal(await hasil(tantangan200), null);
  });

  it("data kosong: tidak ada prakiraan", async () => {
    assert.equal(await hasil({ body: { lokasi: {}, data: [] } }), null);
  });

  it("kolom suhu berganti nama: tidak menampilkan 0 °C sebagai data", async () => {
    const asli = json("bmkg-prakiraan-cuaca.json") as { data: { cuaca: Record<string, unknown>[][] }[] };
    for (const hari of asli.data[0].cuaca) {
      for (const slot of hari) {
        slot.suhu = slot.t;
        delete slot.t;
      }
    }
    assert.equal(await hasil({ body: asli }), null);
  });
});

// ---------------------------------------------------------------------------
describe("BMKG TEWS gempa (data.bmkg.go.id)", () => {
  const RUTE_NORMAL: Rute[] = [
    { cocok: "TEWS/autogempa.json", body: json("bmkg-tews-autogempa.json") },
    { cocok: "TEWS/gempaterkini.json", body: json("bmkg-tews-gempaterkini.json") },
    { cocok: "TEWS/gempadirasakan.json", body: json("bmkg-tews-gempadirasakan.json") },
  ];
  const semua = (r: Omit<Rute, "cocok">): Rute[] => [{ cocok: "data.bmkg.go.id/DataMKG/TEWS/", ...r }];

  it("menyimpan gempa Aceh saja, tanpa duplikat antar-feed", async () => {
    const { refreshOverlayLive } = await overlayLive();
    siapkan();
    fetchPalsu(RUTE_NORMAL);
    const r = await refreshOverlayLive("bmkgQuakes", Date.parse("2026-12-01T03:00:00Z"));
    assert.equal(r.ok, true, r.error);
    assert.equal(r.count, 2);
    const baris = keadaan.db.overlay_live_features.filter((b) => b.layer_key === "bmkgQuakes");
    assert.equal(baris.length, 2);
    assert.ok(baris.every((b) => (b.latitude as number) > 2 && (b.longitude as number) < 98.5), "gempa Jember ikut");
    assert.equal(ledger("bmkgQuakes")?.ok, true);
  });

  for (const [nama, rute] of [
    ["403 Cloudflare", semua(tantangan403)],
    ["tantangan Cloudflare 200", semua(tantangan200)],
    ["jaringan putus", []],
    ["format berubah (Infogempa.gempa hilang)", semua({ body: { Infogempa: { earthquakes: [] } } })],
  ] as const) {
    it(`${nama}: gagal, cache lama tetap`, async () => {
      const { refreshOverlayLive } = await overlayLive();
      siapkan({ db: { overlay_live_features: [barisLama("bmkgQuakes", "bmkg")] } });
      fetchPalsu([...rute]);
      const r = await refreshOverlayLive("bmkgQuakes");
      assert.equal(r.ok, false);
      assert.equal(keadaan.db.overlay_live_features.length, 1, "cache lama terhapus");
      assert.equal(ledger("bmkgQuakes")?.ok, false);
    });
  }

  it("feed sah tanpa gempa Aceh tetap sukses kosong", async () => {
    const { refreshOverlayLive } = await overlayLive();
    siapkan();
    const luarAceh = json("bmkg-tews-gempaterkini.json") as { Infogempa: { gempa: { Wilayah: string }[] } };
    luarAceh.Infogempa.gempa = luarAceh.Infogempa.gempa.filter((g) => g.Wilayah.includes("JATIM"));
    fetchPalsu(semua({ body: luarAceh }));
    const r = await refreshOverlayLive("bmkgQuakes");
    assert.equal(r.ok, true, r.error);
    assert.equal(r.count, 0);
  });

  it("P5-01: satu feed gagal dan sisanya tanpa gempa Aceh: gagal, bukan sepi sah", async () => {
    const { refreshOverlayLive } = await overlayLive();
    siapkan({ db: { overlay_live_features: [barisLama("bmkgQuakes", "bmkg")] } });
    const luarAceh = json("bmkg-tews-gempaterkini.json") as { Infogempa: { gempa: { Wilayah: string }[] } };
    luarAceh.Infogempa.gempa = luarAceh.Infogempa.gempa.filter((g) => g.Wilayah.includes("JATIM"));
    // gempaterkini tidak terjangkau; dua feed lain sah tapi tanpa gempa Aceh.
    fetchPalsu([
      { cocok: "TEWS/autogempa.json", body: luarAceh },
      { cocok: "TEWS/gempadirasakan.json", body: luarAceh },
    ]);
    const r = await refreshOverlayLive("bmkgQuakes");
    assert.equal(r.ok, false);
    assert.equal(keadaan.db.overlay_live_features.length, 1, "cache lama terhapus");
    assert.equal(ledger("bmkgQuakes")?.ok, false);
  });
});

// ---------------------------------------------------------------------------
describe("SiPongi titik panas (opsroom indoHotspot)", () => {
  const COCOK = "/api/opsroom/indoHotspot";

  it("menyimpan titik Aceh dengan kepercayaan sedang/tinggi saja", async () => {
    const { refreshOverlayLive } = await overlayLive();
    siapkan();
    const f = fetchPalsu([{ cocok: COCOK, body: json("sipongi-indohotspot.json") }]);
    const r = await refreshOverlayLive("sipongiHotspots");
    assert.equal(r.ok, true, r.error);
    assert.equal(r.count, 2);
    assert.match(f.diminta[0], /provinsi=1/);
  });

  for (const [nama, rute] of [
    ["403 Cloudflare", tantangan403],
    ["tantangan Cloudflare 200", tantangan200],
    ["bukan FeatureCollection", { body: { status: "error", message: "maintenance" } }],
    [
      "kolom confidence_level berganti nama",
      {
        body: (() => {
          const fc = json("sipongi-indohotspot.json") as { features: { properties: Record<string, unknown> }[] };
          for (const ft of fc.features) {
            ft.properties.confidence = ft.properties.confidence_level;
            delete ft.properties.confidence_level;
          }
          return fc;
        })(),
      },
    ],
  ] as const) {
    it(`${nama}: gagal, cache lama tetap`, async () => {
      const { refreshOverlayLive } = await overlayLive();
      siapkan({ db: { overlay_live_features: [barisLama("sipongiHotspots", "sipongi")] } });
      fetchPalsu([{ cocok: COCOK, ...rute }]);
      const r = await refreshOverlayLive("sipongiHotspots");
      assert.equal(r.ok, false);
      assert.equal(keadaan.db.overlay_live_features.length, 1, "cache lama terhapus");
    });
  }

  it("FeatureCollection kosong tetap sukses kosong", async () => {
    const { refreshOverlayLive } = await overlayLive();
    siapkan();
    fetchPalsu([{ cocok: COCOK, body: { type: "FeatureCollection", features: [] } }]);
    const r = await refreshOverlayLive("sipongiHotspots");
    assert.equal(r.ok, true, r.error);
    assert.equal(r.count, 0);
  });
});

// ---------------------------------------------------------------------------
describe("MAGMA gunung api (magma.esdm.go.id)", () => {
  const MAPS = "magma.esdm.go.id/_api/home/maps";
  const VSI = "vsi.esdm.go.id/data/api/public/home/maps";
  const titik = () =>
    (keadaan.db.overlay_live_features ?? []).filter((b) => b.layer_key === "magmaVolcanoes");

  it("JSON peta: hanya gunung api Aceh yang disimpan, dengan status level", async () => {
    const { refreshOverlayLive } = await overlayLive();
    siapkan({ db: { overlay_live_features: [barisLama("magmaVolcanoes", "magma")] } });
    fetchPalsu([{ cocok: MAPS, body: fixture("src/lib/peringatan-dini/testdata/magma-maps-volcanoes.json") }]);
    const r = await refreshOverlayLive("magmaVolcanoes");
    assert.equal(r.ok, true, r.error);
    assert.equal(r.count, 3);
    const judul = titik().map((b) => String((b.properties as { title?: string }).title)).sort();
    assert.deepEqual(judul, ["Gunung Bur Ni Telong", "Gunung Peut Sague", "Gunung Seulawah Agam"]);
    assert.ok(titik().every((b) => (b.properties as { status?: string }).status === "Level I (Normal)"));
  });

  it("magma.esdm.go.id diblokir: memakai vsi", async () => {
    const { refreshOverlayLive } = await overlayLive();
    siapkan();
    fetchPalsu([
      { cocok: MAPS, ...tantangan403 },
      { cocok: VSI, body: fixture("src/lib/peringatan-dini/testdata/magma-maps-volcanoes.json") },
    ]);
    const r = await refreshOverlayLive("magmaVolcanoes");
    assert.equal(r.ok, true, r.error);
    assert.equal(r.count, 3);
  });

  it("JSON tanpa daftar gunung api: gagal, titik lama tetap", async () => {
    const { refreshOverlayLive } = await overlayLive();
    siapkan({ db: { overlay_live_features: [barisLama("magmaVolcanoes", "magma")] } });
    fetchPalsu([
      { cocok: MAPS, body: { success: true, data: { earthquake: [] } } },
      { cocok: VSI, body: { success: true, data: { earthquake: [] } } },
    ]);
    const r = await refreshOverlayLive("magmaVolcanoes");
    assert.equal(r.ok, false);
    assert.match(String(r.error), /maps:no_volcanoes/);
    assert.equal(keadaan.db.overlay_live_features.length, 1);
  });

  it("tantangan Cloudflare di kedua host: gagal", async () => {
    const { refreshOverlayLive } = await overlayLive();
    siapkan();
    fetchPalsu([
      { cocok: MAPS, ...tantangan403 },
      { cocok: VSI, ...tantangan403 },
    ]);
    const r = await refreshOverlayLive("magmaVolcanoes");
    assert.equal(r.ok, false);
    assert.match(String(r.error), /upstream_403/);
  });
});

// ---------------------------------------------------------------------------
describe("NASA FIRMS (CSV area)", () => {
  const firms = () => import(urlModul("src/lib/nasa-nrt/firms.ts"));
  const COCOK = "firms.modaps.eosdis.nasa.gov/api/area/csv/";

  it("membaca CSV dan menyaring ke kotak Aceh", async () => {
    const { fetchFirmsCsv } = await firms();
    const f = fetchPalsu([{ cocok: COCOK, body: fixture("firms-viirs-snpp.csv"), headers: { "content-type": "text/csv" } }]);
    const fc = await fetchFirmsCsv("KUNCI-UJI");
    assert.equal(fc.features.length, 1);
    assert.equal(fc.metadata.status, "ok");
    assert.equal(fc.metadata.observed_at, "2026-12-01");
    assert.match(f.diminta[0], /VIIRS_SNPP_NRT\//);
  });

  it("CSV hanya header: sukses kosong", async () => {
    const { fetchFirmsCsv } = await firms();
    fetchPalsu([{ cocok: COCOK, body: fixture("firms-header-saja.csv") }]);
    const fc = await fetchFirmsCsv("KUNCI-UJI");
    assert.equal(fc.features.length, 0);
    assert.equal(fc.metadata.status, "ok");
  });

  for (const [nama, rute] of [
    ["403", tantangan403],
    ["halaman HTML dengan 200", tantangan200],
    ["kunci salah", { body: "Invalid MAP_KEY." }],
    ["kolom latitude berganti nama", { body: fixture("firms-viirs-snpp.csv").replace("latitude", "lat") }],
  ] as const) {
    it(`${nama}: melempar galat`, async () => {
      const { fetchFirmsCsv } = await firms();
      fetchPalsu([{ cocok: COCOK, ...rute }]);
      await assert.rejects(fetchFirmsCsv("KUNCI-UJI"));
    });
  }
});

// ---------------------------------------------------------------------------
describe("Tatonas hidrologi (dt_data bertanda tangan)", () => {
  const tatonas = () => import(urlModul("src/lib/tatonas/client.ts"));
  const WAKTU = { body: { time: 1_764_560_000 } };
  afterEach(() => {
    delete process.env.TATONAS_SIGNING_KEY;
  });

  it("membaca pos BWS Aceh dengan header tanda tangan", async () => {
    process.env.TATONAS_SIGNING_KEY = "kunci-uji";
    const { fetchTatonasDtData } = await tatonas();
    fetchPalsu([
      { cocok: /server[-_]?time/i, ...WAKTU },
      { cocok: /dt_data/i, body: json("tatonas-dt-data.json") },
    ]);
    const data = await fetchTatonasDtData();
    assert.ok(data.plantData["026"]);
  });

  for (const [nama, dt] of [
    ["dt_data tantangan Cloudflare 200", tantangan200],
    ["dt_data tanpa plantData", { body: { liveAlertData: [] } }],
  ] as const) {
    it(`${nama}: melempar galat`, async () => {
      process.env.TATONAS_SIGNING_KEY = "kunci-uji";
      const { fetchTatonasDtData } = await tatonas();
      fetchPalsu([
        { cocok: /server[-_]?time/i, ...WAKTU },
        { cocok: /dt_data/i, ...dt },
      ]);
      await assert.rejects(fetchTatonasDtData());
    });
  }

  it("403 pada dt_data: sinkron ulang jam server lalu coba sekali lagi", async (t) => {
    process.env.TATONAS_SIGNING_KEY = "kunci-uji";
    const { fetchTatonasDtData } = await tatonas();
    let percobaan = 0;
    t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
      const url = String(input instanceof Request ? input.url : input);
      if (/server[-_]?time/i.test(url)) return Response.json(WAKTU.body);
      percobaan += 1;
      return percobaan === 1 ? new Response("expired", { status: 403 }) : Response.json(json("tatonas-dt-data.json"));
    });
    const data = await fetchTatonasDtData();
    assert.ok(data.plantData["026"]);
    assert.equal(percobaan, 2);
  });
});

// ---------------------------------------------------------------------------
describe("BMKG peringatan gelombang tinggi (PDGT)", () => {
  const maritim = () => import(urlModul("src/lib/peringatan-dini/maritim.ts"));
  const HALAMAN = "www.bmkg.go.id/peringatan-dini/gelombang-tinggi";
  const DATAWEB = "dataweb.bmkg.go.id/maritim/fisp/api/warning/warnings.json";
  const KODE_ACEH = ["M.01", "M.03", "P.A.05", "P.A.08"];
  const kodeTersimpan = () =>
    baris()
      .filter((b) => b.external_id !== "__status__")
      .map((b) => String(b.kode))
      .sort();
  const baris = () => keadaan.db.maritime_warning_cache ?? [];
  const status = () => baris().find((b) => b.external_id === "__status__");
  const lama = () => ({
    maritime_warning_cache: [
      { external_id: "lama:m-01", kode: "M.01", nama: "Selat Malaka bagian utara", wave_cat: "Sedang" },
    ],
  });

  it("JSON dataweb: menyimpan perairan Aceh saja, dengan masa berlaku", async () => {
    const { refreshMaritimeWarnings } = await maritim();
    siapkan({ db: lama() });
    fetchPalsu([{ cocok: DATAWEB, body: fixture("src/lib/peringatan-dini/testdata/bmkg-warnings-snippet.json") }]);
    const r = await refreshMaritimeWarnings();
    assert.equal(r.ok, true, r.error);
    assert.deepEqual(kodeTersimpan(), KODE_ACEH);
    assert.ok(!baris().some((b) => b.external_id === "lama:m-01"), "baris lama tidak diganti");
    const m03 = baris().find((b) => b.kode === "M.03");
    assert.equal(m03?.wave_cat, "Sedang");
    assert.equal(m03?.valid_from, "2026-12-01T07:00:00+07:00");
    assert.equal(m03?.valid_to, "2026-12-04T07:00:00+07:00");
  });

  it("dataweb diblokir: membaca payload Nuxt halaman www", async () => {
    const { refreshMaritimeWarnings } = await maritim();
    siapkan({ db: lama() });
    fetchPalsu([
      { cocok: DATAWEB, ...tantangan403 },
      { cocok: HALAMAN, body: fixture("src/lib/peringatan-dini/testdata/pdgt-www-nuxt-snippet.html") },
    ]);
    const r = await refreshMaritimeWarnings();
    assert.equal(r.ok, true, r.error);
    assert.deepEqual(kodeTersimpan(), KODE_ACEH);
  });

  it("tidak ada peringatan untuk Aceh: sukses dengan 0 perairan, baris lama dihapus", async () => {
    const { refreshMaritimeWarnings } = await maritim();
    siapkan({ db: lama() });
    const data = JSON.parse(fixture("src/lib/peringatan-dini/testdata/bmkg-warnings-snippet.json")) as Record<
      string,
      { data: { warning: Record<string, string[]> } }
    >;
    delete data.Aceh;
    data.Indonesia.data.warning.sedang = ["Laut Jawa bagian timur"];
    fetchPalsu([{ cocok: DATAWEB, body: data }]);
    const r = await refreshMaritimeWarnings();
    assert.equal(r.ok, true, r.error);
    assert.equal(r.count, 0);
    assert.deepEqual(kodeTersimpan(), []);
    assert.equal((status()?.payload as { ok: boolean }).ok, true);
  });

  it("membaca buletin dari halaman www (JSON maritim diblokir) dan menyimpan perairan Aceh", async () => {
    const { refreshMaritimeWarnings } = await maritim();
    siapkan({ db: lama() });
    fetchPalsu([
      { cocok: "maritim.bmkg.go.id/", ...tantangan403 },
      { cocok: HALAMAN, body: fixture("src/lib/peringatan-dini/testdata/pdgt-nasional-snippet.md") },
    ]);
    const r = await refreshMaritimeWarnings();
    assert.equal(r.ok, true, r.error);
    assert.ok(r.count >= 4, `count ${r.count}`);
    assert.equal(baris().filter((b) => b.external_id !== "__status__").length, r.count);
    assert.ok(!baris().some((b) => String(b.nama).includes("Jawa")), "perairan Jawa ikut tersimpan");
    assert.equal((status()?.payload as { ok: boolean }).ok, true);
  });

  it("gagal menyimpan ke cache: dilaporkan gagal, bukan sukses", async () => {
    const { refreshMaritimeWarnings } = await maritim();
    siapkan({ opsi: { galat: { "maritime_warning_cache:upsert": { code: "57014", message: "timeout" } } } });
    fetchPalsu([{ cocok: HALAMAN, body: fixture("src/lib/peringatan-dini/testdata/pdgt-nasional-snippet.md") }]);
    const r = await refreshMaritimeWarnings();
    assert.equal(r.ok, false);
  });

  for (const [nama, rute] of [
    ["403 Cloudflare", tantangan403],
    ["tantangan Cloudflare 200", tantangan200],
  ] as const) {
    it(`${nama}: gagal, peringatan lama tetap`, async () => {
      const { refreshMaritimeWarnings } = await maritim();
      siapkan({ db: lama() });
      fetchPalsu([
        { cocok: "maritim.bmkg.go.id/", ...tantangan403 },
        { cocok: HALAMAN, ...rute },
      ]);
      const r = await refreshMaritimeWarnings();
      assert.equal(r.ok, false);
      assert.ok(baris().some((b) => b.external_id === "lama:m-01"), "peringatan lama terhapus");
      assert.equal((status()?.payload as { ok: boolean }).ok, false);
    });
  }
});

// ---------------------------------------------------------------------------
// Rekaman nyata dari scripts/rekam-fixture-sumber.mjs (tidak di-commit). Bila ada,
// parser harus masih bisa membacanya; bila tidak ada, tes ini dilewati.
describe("rekaman nyata (bila ada)", () => {
  const ada = (nama: string) => existsSync(path.join(__dirname, "../test/fixtures/sumber/rekaman", nama));
  const rekaman = (nama: string) => fixture(`rekaman/${nama}`);
  const lewati = (nama: string) => (ada(nama) ? false : `rekaman ${nama} belum ada`);

  it("BMKG prakiraan cuaca", { skip: lewati("bmkg-prakiraan-cuaca.json") }, async () => {
    const { fetchBmkgForecast } = await import(urlModul("src/lib/weather/bmkg.ts"));
    fetchPalsu([{ cocok: "prakiraan-cuaca", body: rekaman("bmkg-prakiraan-cuaca.json") }]);
    assert.ok(await fetchBmkgForecast({ slug: "x", kabupaten_kota: "x", kabupaten_kota_kode: "x", adm2: "11.01", adm4: "11.01.01.2001", latitude: 3, longitude: 97, is_kota: false }));
  });

  it("BMKG TEWS", { skip: lewati("bmkg-tews-gempaterkini.json") }, async () => {
    const { refreshOverlayLive } = await overlayLive();
    siapkan();
    fetchPalsu(
      ["autogempa", "gempaterkini", "gempadirasakan"]
        .filter((n) => ada(`bmkg-tews-${n}.json`))
        .map((n) => ({ cocok: `TEWS/${n}.json`, body: rekaman(`bmkg-tews-${n}.json`) })),
    );
    const r = await refreshOverlayLive("bmkgQuakes");
    assert.equal(r.ok, true, r.error);
  });

  it("SiPongi", { skip: lewati("sipongi-indohotspot.json") }, async () => {
    const { refreshOverlayLive } = await overlayLive();
    siapkan();
    fetchPalsu([{ cocok: "indoHotspot", body: rekaman("sipongi-indohotspot.json") }]);
    const r = await refreshOverlayLive("sipongiHotspots");
    assert.equal(r.ok, true, r.error);
  });

  it("PDGT", { skip: lewati("pdgt-nasional.html") }, async () => {
    const { parsePdgtBulletin } = await import(urlModul("src/lib/peringatan-dini/maritim-parse.ts"));
    const p = parsePdgtBulletin(rekaman("pdgt-nasional.html"));
    assert.ok(p.waters.length > 0 || p.valid_from, "buletin tidak terbaca");
  });

  it("FIRMS", { skip: lewati("firms-viirs-snpp.csv") }, async () => {
    const { parseFirmsCsv } = await import(urlModul("src/lib/nasa-nrt/firms.ts"));
    assert.equal(parseFirmsCsv(rekaman("firms-viirs-snpp.csv"), new Date().toISOString()).metadata.status, "ok");
  });
});
