// Tes perilaku layanan brief harian terhadap Supabase palsu: menyusun ringkasan
// dari cache overlay dan kejadian, menyimpan brief sekali per hari, mengelola
// pelanggan dengan nomor terenkripsi, dan mengirim antrean WhatsApp.
import { keadaan, siapkan, urlModul } from "@/test/route";
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { emptyMaritimCard, type PeringatanDiniResponse } from "@/lib/peringatan-dini-types";
import { todayJakartaYmd } from "@/lib/sik/kunci-statis";

const WAKTU = "2026-12-01T00:00:00.000Z";
const PERINGATAN: PeringatanDiniResponse = {
  cuaca: { kind: "cuaca", tone: "neutral", empty: true, highlights: [], extra_count: 0, fetched_at: WAKTU, providers: ["bmkg"], href: "#cuaca", stale: false, source: "live" },
  magma: { kind: "magma", tone: "neutral", empty: true, event: null, fetched_at: WAKTU, href: "https://magma.esdm.go.id/", stale: false, source: "live" },
  sipongi: { kind: "sipongi", tone: "neutral", empty: true, points: [], fetched_at: WAKTU, href: "https://sipongi.gakkum.kehutanan.go.id/peta", stale: false, source: "live" },
  tatonas: { kind: "tatonas", tone: "neutral", empty: true, highlights: [], extra_count: 0, station_count: 0, fetched_at: WAKTU, href: "https://tatonas.co.id/monitoring/", stale: false, source: "live" },
  maritim: emptyMaritimCard(WAKTU),
} as PeringatanDiniResponse;

mock.module(urlModul("src/lib/peringatan-dini/service.ts"), {
  namedExports: { getPeringatanDini: async () => structuredClone(PERINGATAN) },
});

const layanan = () => import(urlModul("src/lib/daily-brief/service.ts")) as Promise<typeof import("./service")>;

const ENV = {
  LAPORAN_PII_KEY: "11".repeat(32),
  LAPORAN_PII_KEY_ID: "uji",
  WHATSAPP_GATEWAY_URL: "https://wa.uji.invalid/send",
  WHATSAPP_GATEWAY_TOKEN: "token-uji",
};
let envLama: Record<string, string | undefined> = {};
let pulihkanFetch: (() => void) | null = null;
beforeEach(() => {
  envLama = Object.fromEntries(Object.keys(ENV).map((k) => [k, process.env[k]]));
  Object.assign(process.env, ENV);
});
afterEach(() => {
  for (const [k, v] of Object.entries(envLama)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  pulihkanFetch?.();
  pulihkanFetch = null;
});

const HARI = "2026-12-01";

/** Data cache untuk satu hari brief: 2 gempa (1 di luar jendela), 1 titik panas, 1 kejadian aktif. */
function dbHari() {
  return {
    overlay_live_features: [
      { id: "bmkg-1", layer_key: "bmkgQuakes", source: "bmkg", latitude: 2.61, longitude: 96.05, occurred_at: "2026-12-01T02:12:44.000Z", properties: { title: "41 km BaratDaya SINABANG-ACEH", magnitude: "5.1" } },
      { id: "bmkg-lama", layer_key: "bmkgQuakes", source: "bmkg", latitude: 4.95, longitude: 95.21, occurred_at: "2026-11-20T02:00:00.000Z", properties: { title: "lama" } },
      { id: "sp-1", layer_key: "sipongiHotspots", source: "sipongi", latitude: 4.14, longitude: 96.13, occurred_at: null, properties: { title: "Alue Bilie, Darul Makmur, Nagan Raya", confidence_level: "high", tanggal: HARI } },
      { id: "sp-tanpa-nama", layer_key: "sipongiHotspots", source: "sipongi", latitude: 4.2, longitude: 96.2, occurred_at: null, properties: {} },
    ],
    kejadian_operasi: [
      { id: "k1", nomor: "KJ-1", jenis_bencana: "banjir", nama_kejadian: "Banjir Uji", status: "aktif", kabupaten: "Aceh Besar", kecamatan: "Lhoong", desa_ringkas: "Desa Uji", waktu_kejadian: "2026-11-30T10:00:00Z", latitude: 5.1, longitude: 95.3 },
      { id: "k2", nomor: "KJ-2", jenis_bencana: "longsor", nama_kejadian: "Selesai", status: "selesai", kabupaten: "Aceh Besar", kecamatan: "x", desa_ringkas: "x", waktu_kejadian: "2026-11-01T10:00:00Z", latitude: 5, longitude: 95 },
    ],
    daily_briefs: [
      { id: "b-kemarin", brief_date: "2026-11-30", summary: { feeds: [{ kind: "gempa", count: 3 }, { kind: "kejadian", count: 0 }] }, whatsapp_enqueued_at: "2026-11-30T00:30:00Z" },
    ],
  };
}

describe("menyusun dan menyimpan brief", () => {
  it("menghitung gempa dalam jendela hari WIB saja", async () => {
    const { countBmkgQuakesForDate, listBmkgQuakesForDate } = await layanan();
    siapkan({ db: dbHari() });
    const komposisi = new Date("2026-12-01T05:00:00Z");
    assert.deepEqual(await countBmkgQuakesForDate(HARI, komposisi), { queryOk: true, count: 1 });
    const daftar = await listBmkgQuakesForDate(HARI, komposisi);
    assert.equal(daftar.length, 1);
  });

  it("galat query gempa dilaporkan sebagai tidak tersedia, bukan nol", async () => {
    const { countBmkgQuakesForDate, listBmkgQuakesForDate } = await layanan();
    siapkan({ db: dbHari(), opsi: { galat: { "overlay_live_features:select": { code: "57014", message: "timeout" } } } });
    assert.deepEqual(await countBmkgQuakesForDate(HARI), { queryOk: false, count: null });
    assert.deepEqual(await listBmkgQuakesForDate(HARI), []);
  });

  it("titik panas tanpa desa/kecamatan/kabupaten dibuang", async () => {
    const { loadSipongiHotspotCoords } = await layanan();
    siapkan({ db: dbHari() });
    const titik = await loadSipongiHotspotCoords();
    assert.deepEqual(titik.map((t) => [t.desa, t.kecamatan, t.kabkota, t.confidence]), [["Alue Bilie", "Darul Makmur", "Nagan Raya", "high"]]);
  });

  it("kejadian aktif saja, dengan jumlah dari count", async () => {
    const { loadActiveKejadian } = await layanan();
    siapkan({ db: dbHari() });
    const { stats, items } = await loadActiveKejadian();
    assert.deepEqual(stats, { rowOk: true, activeIncidents: 1 });
    assert.equal(items?.[0].nomor, "KJ-1");
  });

  it("galat kejadian jatuh ke live_stats", async () => {
    const { loadActiveKejadian } = await layanan();
    siapkan({
      db: { ...dbHari(), live_stats: [{ id: 1, active_incidents: 4 }] },
      opsi: { galat: { "kejadian_operasi:select": { code: "57014", message: "timeout" } } },
    });
    const { stats, items } = await loadActiveKejadian();
    assert.deepEqual(stats, { rowOk: true, activeIncidents: 4 });
    assert.equal(items, undefined);
  });

  it("membaca jumlah kemarin dari brief kemarin", async () => {
    const { loadYesterdayCounts } = await layanan();
    siapkan({ db: dbHari() });
    assert.deepEqual(await loadYesterdayCounts(HARI), {
      yesterdayDate: "2026-11-30",
      yesterdayCounts: { gempa: 3, kejadian: 0 },
    });
    siapkan();
    assert.deepEqual(await loadYesterdayCounts(HARI), { yesterdayDate: null, yesterdayCounts: null });
  });

  it("menyimpan brief sekali; panggilan kedua memakai yang tersimpan kecuali force", async () => {
    const { upsertDailyBrief, loadPublicBrief } = await layanan();
    siapkan({ db: dbHari() });
    const pertama = await upsertDailyBrief(HARI);
    assert.equal(pertama.created, true);
    const baris = keadaan.db.daily_briefs.find((b) => b.brief_date === HARI);
    assert.ok(baris);
    assert.ok(baris.sources && typeof baris.sources === "object");
    const gempa = pertama.summary.feeds.find((f) => f.kind === "gempa");
    assert.equal(gempa?.count, 1);

    const kedua = await upsertDailyBrief(HARI);
    assert.equal(kedua.created, false);
    assert.equal(keadaan.db.daily_briefs.filter((b) => b.brief_date === HARI).length, 1);

    assert.equal((await upsertDailyBrief(HARI, { force: true })).created, true);
    assert.deepEqual((await loadPublicBrief(HARI))?.feeds.length, pertama.summary.feeds.length);
  });

  it("brief publik: tanggal tidak sah atau ringkasan rusak = null", async () => {
    const { loadPublicBrief } = await layanan();
    siapkan({ db: { daily_briefs: [{ id: "x", brief_date: HARI, summary: { rusak: true } }] } });
    assert.equal(await loadPublicBrief("2026-13-45"), null);
    assert.equal(await loadPublicBrief(HARI), null);
    assert.equal(await loadPublicBrief("2026-11-29"), null);
  });

  it("menyimpan brief butuh service role", async () => {
    const { upsertDailyBrief } = await layanan();
    siapkan({ adaService: false });
    await assert.rejects(upsertDailyBrief(HARI), /service role/);
  });

  it("galat simpan brief dilempar", async () => {
    const { upsertDailyBrief } = await layanan();
    siapkan({ db: dbHari(), opsi: { galat: { "daily_briefs:upsert": { code: "57014", message: "timeout" } } } });
    await assert.rejects(upsertDailyBrief(HARI), /timeout/);
  });
});

describe("pelanggan brief", () => {
  it("nomor disimpan terenkripsi, ditampilkan tersamar, dan diekspor utuh hanya di CSV", async () => {
    const { addSubscriber, listSubscribers, exportSubscriberCsv } = await layanan();
    siapkan();
    const p = await addSubscriber({ phone: "0812-3456-7890", name: "  Warga Uji  " });
    assert.equal(p.status, "active");
    assert.equal(p.name, "Warga Uji");
    assert.ok(!p.phoneMasked.includes("34567890"), p.phoneMasked);
    const baris = keadaan.db.daily_brief_subscribers[0];
    assert.ok(!String(baris.phone_enc).includes("81234567890"), "nomor tersimpan polos");

    const daftar = await listSubscribers();
    assert.equal(daftar[0].phoneMasked, p.phoneMasked);
    const csv = await exportSubscriberCsv();
    assert.match(csv.split("\n")[0], /^id,name,status,phone,subscribed_at$/);
    assert.match(csv, /6281234567890/);
  });

  it("nomor terlalu pendek ditolak", async () => {
    const { addSubscriber } = await layanan();
    siapkan();
    await assert.rejects(addSubscriber({ phone: "123" }), /tidak valid/);
    assert.equal((keadaan.db.daily_brief_subscribers ?? []).length, 0);
  });

  it("menambah nomor yang sama memperbarui baris, tidak menggandakan", async () => {
    const { addSubscriber } = await layanan();
    siapkan();
    await addSubscriber({ phone: "081234567890" });
    await addSubscriber({ phone: "+62 812 3456 7890", name: "Baru" });
    assert.equal(keadaan.db.daily_brief_subscribers.length, 1);
    assert.equal(keadaan.db.daily_brief_subscribers[0].name, "Baru");
  });

  it("nomor yang tidak bisa didekripsi tampil sebagai ***", async () => {
    const { listSubscribers } = await layanan();
    siapkan({ db: { daily_brief_subscribers: [{ id: "s1", name: null, status: "active", phone_enc: "v2:uji:rusak:rusak:rusak", subscribed_at: WAKTU, created_at: WAKTU }] } });
    assert.equal((await listSubscribers())[0].phoneMasked, "***");
  });

  it("berhenti berlangganan mengisi unsubscribed_at; aktif lagi mengosongkannya", async () => {
    const { updateSubscriberStatus } = await layanan();
    siapkan({ db: { daily_brief_subscribers: [{ id: "s1", status: "active", phone_enc: "x" }] } });
    await updateSubscriberStatus("s1", "unsubscribed");
    assert.ok(keadaan.db.daily_brief_subscribers[0].unsubscribed_at);
    await updateSubscriberStatus("s1", "active");
    assert.equal(keadaan.db.daily_brief_subscribers[0].unsubscribed_at, null);
  });
});

describe("pengiriman WhatsApp", () => {
  async function dbPengiriman(nomor: string[]) {
    const { encryptPii } = await import(urlModul("src/lib/laporan/crypto.ts"));
    return {
      daily_briefs: [{ id: "b1", brief_date: HARI, summary: { feeds: [], briefDate: HARI }, whatsapp_enqueued_at: null }],
      daily_brief_subscribers: [
        ...nomor.map((n, i) => ({ id: `s${i + 1}`, status: "active", phone_enc: encryptPii(n) })),
        { id: "s-berhenti", status: "unsubscribed", phone_enc: encryptPii("6280000000000") },
      ],
    };
  }

  it("mengirim ke pelanggan aktif saja; kegagalan gateway dicatat per pesan", async () => {
    const { enqueueAndSend } = await layanan();
    siapkan({ db: await dbPengiriman(["6281111111111", "6282222222222", "6283333333333"]), opsi: { unik: { daily_brief_message_logs: [["subscriber_id", "brief_id"]] } } });
    let n = 0;
    const tujuan: string[] = [];
    const m = mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
      tujuan.push(String(init.body));
      n += 1;
      return n === 2 ? new Response("down", { status: 502 }) : new Response("{}", { status: 200 });
    });
    pulihkanFetch = () => m.mock.restore();

    const hasil = await enqueueAndSend(HARI);
    assert.deepEqual(hasil, { enqueued: 3, sent: 2, failed: 1, sisa: false });
    assert.ok(!tujuan.some((b) => b.includes("6280000000000")), "pelanggan berhenti tetap dikirimi");
    const log = keadaan.db.daily_brief_message_logs;
    assert.equal(log.filter((l) => l.status === "sent").length, 2);
    const gagal = log.find((l) => l.status === "failed");
    assert.match(String(gagal?.error_message), /502/);
    assert.ok(keadaan.db.daily_briefs[0].whatsapp_enqueued_at);

    // Antrean ulang tidak menggandakan log dan tidak mengirim ulang yang sudah terkirim.
    const ulang = await enqueueAndSend(HARI);
    assert.equal(ulang.sent, 0);
    assert.equal(keadaan.db.daily_brief_message_logs.length, 3);
  });

  it("melewati batas 50 pesan per batch sampai antrean habis", async () => {
    const { enqueueAndSend } = await layanan();
    const nomor = Array.from({ length: 120 }, (_, i) => `62812${String(i).padStart(8, "0")}`);
    siapkan({ db: await dbPengiriman(nomor) });
    const m = mock.method(globalThis, "fetch", async () => new Response("{}", { status: 200 }));
    pulihkanFetch = () => m.mock.restore();
    const hasil = await enqueueAndSend(HARI);
    assert.deepEqual(hasil, { enqueued: 120, sent: 120, failed: 0, sisa: false });
  });

  it("berhenti di batas waktu dan cron berikutnya melanjutkan sisa antrean", async () => {
    const { enqueueAndSend, runDailyBriefCron } = await layanan();
    const nomor = Array.from({ length: 5 }, (_, i) => `62813${String(i).padStart(8, "0")}`);
    const db = await dbPengiriman(nomor);
    db.daily_briefs[0].brief_date = todayJakartaYmd();
    siapkan({ db, opsi: { unik: { daily_brief_message_logs: [["subscriber_id", "brief_id"]] } } });
    const m = mock.method(globalThis, "fetch", async () => new Response("{}", { status: 200 }));
    pulihkanFetch = () => m.mock.restore();

    // Batas waktu sudah lewat: antrean terbentuk, tidak ada yang dikirim.
    const awal = await enqueueAndSend(todayJakartaYmd(), Date.now() - 1);
    assert.deepEqual(awal, { enqueued: 5, sent: 0, failed: 0, sisa: true });
    assert.equal(keadaan.db.daily_brief_message_logs.filter((l) => l.status === "pending").length, 5);

    // Brief sudah diklaim; cron lanjutan hanya mengirim sisa.
    const lanjut = await runDailyBriefCron();
    assert.equal(lanjut.skipped, true);
    assert.equal(lanjut.sent, 5);
    assert.equal(lanjut.sisa, false);
    assert.equal(m.mock.callCount(), 5);

    // Tanpa sisa, cron berikutnya tidak mengirim apa pun.
    const lagi = await runDailyBriefCron();
    assert.equal(lagi.sent, 0);
    assert.equal(m.mock.callCount(), 5);
  });

  it("baris yang sedang diklaim pemanggilan lain tidak dikirim ulang", async () => {
    const { enqueueAndSend } = await layanan();
    siapkan({ db: await dbPengiriman(["6281111111111", "6282222222222"]), opsi: { unik: { daily_brief_message_logs: [["subscriber_id", "brief_id"]] } } });
    const m = mock.method(globalThis, "fetch", async () => new Response("{}", { status: 200 }));
    pulihkanFetch = () => m.mock.restore();
    await enqueueAndSend(HARI, Date.now() - 1);
    // Satu baris baru saja diklaim pemanggilan lain (sewa masih berlaku).
    keadaan.db.daily_brief_message_logs[0].sent_at = new Date().toISOString();
    const hasil = await enqueueAndSend(HARI);
    assert.equal(hasil.sent, 1);
    assert.equal(m.mock.callCount(), 1);
  });

  it("brief belum ada: melempar galat", async () => {
    const { enqueueAndSend } = await layanan();
    siapkan();
    await assert.rejects(enqueueAndSend(HARI), /Brief belum ada/);
  });
});

describe("cron brief harian", () => {
  it("hari yang sudah diklaim dilewati tanpa mengirim", async () => {
    const { runDailyBriefCron } = await layanan();
    const hari = todayJakartaYmd();
    siapkan({ db: { daily_briefs: [{ id: "b", brief_date: hari, summary: { feeds: [] }, whatsapp_enqueued_at: "2026-12-01T00:00:00Z" }] } });
    const r = await runDailyBriefCron();
    assert.equal(r.skipped, true);
    assert.ok(!keadaan.klien.panggilan.some((p) => p.jenis === "daily_brief_message_logs:upsert"));
  });

  it("hari baru: menyusun brief, mengklaim, lalu mengirim", async () => {
    const { runDailyBriefCron } = await layanan();
    const { encryptPii } = await import(urlModul("src/lib/laporan/crypto.ts"));
    siapkan({ db: { daily_brief_subscribers: [{ id: "s1", status: "active", phone_enc: encryptPii("6281111111111") }] } });
    const m = mock.method(globalThis, "fetch", async () => new Response("{}", { status: 200 }));
    pulihkanFetch = () => m.mock.restore();
    const r = await runDailyBriefCron();
    assert.equal(r.skipped, false);
    assert.equal(r.created, true);
    assert.equal(r.sent, 1);
    assert.ok(keadaan.db.daily_briefs[0].whatsapp_enqueued_at);
  });
});

describe("nomor ganda (phone_enc acak per enkripsi)", () => {
  it("nomor yang sama di dua baris hanya dikirimi sekali", async () => {
    const { enqueueAndSend } = await layanan();
    const { encryptPii } = await import(urlModul("src/lib/laporan/crypto.ts"));
    siapkan({
      db: {
        daily_briefs: [{ id: "b1", brief_date: HARI, summary: { feeds: [] }, whatsapp_enqueued_at: null }],
        daily_brief_subscribers: [
          { id: "s1", status: "active", phone_enc: encryptPii("6281111111111") },
          { id: "s2", status: "active", phone_enc: encryptPii("6281111111111") },
        ],
      },
    });
    const m = mock.method(globalThis, "fetch", async () => new Response("{}", { status: 200 }));
    pulihkanFetch = () => m.mock.restore();
    assert.deepEqual(await enqueueAndSend(HARI), { enqueued: 1, sent: 1, failed: 0, sisa: false });
  });
});
