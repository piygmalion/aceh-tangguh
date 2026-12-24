import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { baca, permintaan, siapkan } from "@/test/route";
import { bacaFormTerbatas, bacaJsonTerbatas, BATAS_BODY } from "./batas-body";

/** Body mengalir tanpa Content-Length, seperti kiriman chunked. */
function mengalir(potongan: number, ukuran: number) {
  let terkirim = 0;
  let dibatalkan = false;
  const body = new ReadableStream<Uint8Array>({
    pull(c) {
      if (terkirim++ >= potongan) return c.close();
      c.enqueue(new Uint8Array(ukuran).fill(32));
    },
    cancel() {
      dibatalkan = true;
    },
  });
  const req = new Request("https://aceh.uji/", { method: "POST", body, duplex: "half" } as RequestInit);
  return { req, terkirim: () => terkirim, dibatalkan: () => dibatalkan };
}

describe("bacaJsonTerbatas", () => {
  const post = (body: string, headers?: Record<string, string>) =>
    new Request("https://aceh.uji/", { method: "POST", body, headers });

  it("tepat di batas diterima, satu byte di atasnya 413", async () => {
    const tepat = JSON.stringify("a".repeat(98));
    assert.equal((await bacaJsonTerbatas(post(tepat), 100)).terlaluBesar, undefined);
    assert.equal((await bacaJsonTerbatas(post(tepat + " "), 100)).terlaluBesar?.status, 413);
  });

  it("menghitung byte, bukan karakter", async () => {
    assert.equal((await bacaJsonTerbatas(post(JSON.stringify("é".repeat(60))), 100)).terlaluBesar?.status, 413);
  });

  it("berhenti membaca kiriman tanpa Content-Length begitu melewati batas", async () => {
    const m = mengalir(1000, 1024);
    assert.equal((await bacaJsonTerbatas(m.req, 4096)).terlaluBesar?.status, 413);
    assert.ok(m.terkirim() < 20, `terbaca ${m.terkirim()} potongan`);
    assert.ok(m.dibatalkan());
  });

  it("menolak dari Content-Length tanpa membaca isi", async () => {
    const r = await bacaJsonTerbatas(post("{}", { "content-length": "999999" }), 100);
    assert.equal(r.terlaluBesar?.status, 413);
  });

  it("body kosong atau rusak menjadi undefined, null JSON tetap null", async () => {
    for (const [isi, harap] of [["", undefined], ["{", undefined], ["null", null]] as const) {
      const r = await bacaJsonTerbatas(post(isi), 100);
      assert.ok(!r.terlaluBesar);
      assert.equal(r.data, harap);
    }
  });
});

describe("bacaFormTerbatas", () => {
  it("berkas dan kolom teks tetap utuh", async () => {
    const f = new FormData();
    f.set("file", new File([new Uint8Array([1, 2, 255])], "a.jpg", { type: "image/jpeg" }));
    f.set("field_key", "foto");
    const r = await bacaFormTerbatas(new Request("https://aceh.uji/", { method: "POST", body: f }), 4096);
    assert.ok(!r.terlaluBesar && r.data);
    assert.equal(r.data.get("field_key"), "foto");
    assert.deepEqual([...new Uint8Array(await (r.data.get("file") as File).arrayBuffer())], [1, 2, 255]);
  });

  it("bukan formulir menjadi null, terlalu besar 413", async () => {
    const r = await bacaFormTerbatas(new Request("https://aceh.uji/", { method: "POST", body: "{}" }), 100);
    assert.ok(!r.terlaluBesar);
    assert.equal(r.data, null);
    assert.equal((await bacaFormTerbatas(mengalir(10, 100).req, 100)).terlaluBesar?.status, 413);
  });
});

describe("rute publik menolak body di atas batas dengan 413", () => {
  const RUTE: Array<[string, () => Promise<{ POST: (r: never) => Promise<Response> }>, number]> = [
    ["/api/laporan/kejadian", () => import("@/app/api/laporan/kejadian/route"), BATAS_BODY.laporan],
    ["/api/laporan/penanganan", () => import("@/app/api/laporan/penanganan/route"), BATAS_BODY.laporan],
    ["/api/laporan/upload", () => import("@/app/api/laporan/upload/route"), BATAS_BODY.unggah],
    ["/api/laporan/upload/langsung", () => import("@/app/api/laporan/upload/langsung/route"), BATAS_BODY.kecil],
    ["/api/laporan/upload/periksa", () => import("@/app/api/laporan/upload/periksa/route"), BATAS_BODY.kecil],
    ["/api/panduan/ask", () => import("@/app/api/panduan/ask/route"), BATAS_BODY.kecil],
    ["/api/panduan/unknown", () => import("@/app/api/panduan/unknown/route"), BATAS_BODY.kecil],
    ["/api/sik/public", () => import("@/app/api/sik/public/route"), BATAS_BODY.kecil],
  ];
  // Tanpa ini /api/panduan/ask berhenti di 503 sebelum membaca body.
  const LLM = { PANDUAN_LLM_ENABLED: "1", PANDUAN_LLM_PROVIDER: "grok", XAI_API_KEY: "uji" };
  const lama = Object.fromEntries(Object.keys(LLM).map((k) => [k, process.env[k]]));
  before(() => void Object.assign(process.env, LLM));
  after(() => {
    for (const [k, v] of Object.entries(lama)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });
  for (const [url, muat, batas] of RUTE) {
    it(url, async () => {
      siapkan();
      const { POST } = await muat();
      const res = await baca(await POST(permintaan(url, { body: "x".repeat(batas + 1) }) as never));
      assert.equal(res.status, 413);
    });
  }
});
