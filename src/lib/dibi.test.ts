// Jalur live DIBI (Superset BNPB) dengan fetch palsu: sesi CSRF, empat slice,
// penjaga anomali, dan jatuh ke payload terakhir yang lolos atau fixture.
// Urutan tes penting: modul menyimpan payload live terakhir yang diterima.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, it, mock } from "node:test";
import { urlModul } from "@/test/route";
import { TANTANGAN_CLOUDFLARE } from "@/test/fetch-palsu";

mock.module("next/cache", {
  namedExports: { unstable_cache: (fn: (...a: unknown[]) => unknown) => fn, revalidateTag: () => {}, revalidatePath: () => {} },
});

type Fixture = {
  totals: Record<string, number>;
  by_kategori: Array<Record<string, unknown>>;
  by_kabupaten: Array<Record<string, unknown>>;
  by_tahun: Array<Record<string, unknown>>;
};
const FX = JSON.parse(readFileSync(path.join(process.cwd(), "public/fixtures/dibi-aceh.json"), "utf8")) as Fixture;

/** Superset menjawab per slice; kategori dan kabupaten berbagi slice 33, dibedakan kolom di body. */
function superset(o: { totals?: Record<string, number>; tahun?: Array<Record<string, unknown>>; csrf?: Response } = {}) {
  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes("/security/csrf_token/")) {
      return o.csrf ?? new Response(JSON.stringify({ result: "csrf-uji" }), { headers: { "set-cookie": "session=uji; Path=/" } });
    }
    const body = JSON.parse(String(init?.body ?? "{}")) as { queries: Array<{ columns: string[] }> };
    const kolom = body.queries?.[0]?.columns?.[0];
    const data =
      kolom === "kategori_bencana" ? FX.by_kategori
      : kolom === "kabupaten" ? FX.by_kabupaten
      : kolom === "tahun" ? (o.tahun ?? FX.by_tahun)
      : [o.totals ?? FX.totals];
    return Response.json({ result: [{ status: "success", data }] });
  };
}

const dibi = () => import(urlModul("src/lib/dibi.ts")) as Promise<typeof import("./dibi")>;
let pulihkan: (() => void) | null = null;
function pasang(f: ReturnType<typeof superset>) {
  const m = mock.method(globalThis, "fetch", f);
  pulihkan = () => m.mock.restore();
  return m;
}
afterEach(() => {
  pulihkan?.();
  pulihkan = null;
});

describe("getDibiAceh", () => {
  it("DIBI menjawab tantangan Cloudflare: fixture", async () => {
    pasang(superset({ csrf: new Response(String(TANTANGAN_CLOUDFLARE()), { status: 403 }) }));
    const r = await (await dibi()).getDibiAceh();
    assert.equal(r.source, "fixture");
    assert.equal(r.totals.kejadian, FX.totals.kejadian);
  });

  it("total live tidak sama dengan jumlah per tahun: ditolak, fixture", async () => {
    pasang(superset({ totals: { ...FX.totals, kejadian: FX.totals.kejadian + 5 } }));
    assert.equal((await (await dibi()).getDibiAceh()).source, "fixture");
  });

  it("live sah: dipakai, kabupaten dan kategori terurut menurun, tahun menaik", async () => {
    const m = pasang(superset());
    const r = await (await dibi()).getDibiAceh();
    assert.equal(r.source, "dibi");
    assert.equal(r.totals.kejadian, FX.totals.kejadian);
    const kab = r.by_kabupaten.map((k) => k.kejadian);
    assert.deepEqual(kab, [...kab].sort((a, b) => b - a));
    const th = r.by_tahun.map((t) => t.tahun);
    assert.deepEqual(th, [...th].sort((a, b) => a - b));
    assert.equal(r.metadata.year_from, th[0]);
    // Sesi: cookie dan CSRF dikirim ke query slice.
    const query = m.mock.calls.find((c) => String(c.arguments[0]).includes("/chart/data"));
    const h = new Headers((query?.arguments[1] as RequestInit).headers);
    assert.equal(h.get("X-CSRFToken"), "csrf-uji");
    assert.equal(h.get("Cookie"), "session=uji");
  });

  it("setelah live sah, kegagalan berikutnya memakai payload live terakhir, bukan fixture", async () => {
    pasang(superset({ tahun: [] }));
    const r = await (await dibi()).getDibiAceh();
    assert.equal(r.source, "dibi");
    assert.equal(r.totals.kejadian, FX.totals.kejadian);
  });

  it("penurunan kejadian tajam dari baseline ditolak", async () => {
    const turun = FX.by_tahun.slice(-1);
    const total = Number(turun[0].kejadian);
    pasang(superset({ tahun: turun, totals: { ...FX.totals, kejadian: total } }));
    const r = await (await dibi()).getDibiAceh();
    assert.notEqual(r.totals.kejadian, total, "payload anjlok diterima");
  });
});
