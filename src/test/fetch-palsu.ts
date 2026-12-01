// Pengganti globalThis.fetch untuk tes kontrak sumber eksternal. Tiap rute
// mencocokkan URL (substring atau RegExp) dan menjawab dengan fixture. URL yang
// tidak punya rute dijawab seperti jaringan putus (TypeError "fetch failed"),
// sama dengan yang terjadi bila proxy atau Cloudflare memutus koneksi.

import { readFileSync } from "node:fs";
import path from "node:path";
import { mock } from "node:test";

export type Rute = {
  cocok: string | RegExp;
  status?: number;
  /** Teks apa adanya, atau objek yang dijadikan JSON. */
  body?: string | object;
  headers?: Record<string, string>;
  /** Lempar galat alih-alih menjawab (timeout, DNS). */
  lempar?: Error;
};

const AKAR_FIXTURE = path.resolve(__dirname, "fixtures/sumber");

/** Isi berkas di src/test/fixtures/sumber (atau jalur relatif repo bila diawali "src/"). */
export function fixture(nama: string): string {
  const p = nama.startsWith("src/") ? path.resolve(__dirname, "../..", nama) : path.join(AKAR_FIXTURE, nama);
  return readFileSync(p, "utf8");
}

export const TANTANGAN_CLOUDFLARE = (): Rute["body"] => fixture("cloudflare-challenge.html");

function cocok(rute: Rute, url: string): boolean {
  return typeof rute.cocok === "string" ? url.includes(rute.cocok) : rute.cocok.test(url);
}

/**
 * Memasang fetch palsu sampai `pulihkan()` dipanggil (atau tes selesai bila
 * dipakai dengan `t.mock`). Mengembalikan daftar URL yang diminta.
 */
export function pasangFetch(rute: Rute[]) {
  const diminta: string[] = [];
  const m = mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    diminta.push(url);
    const r = rute.find((x) => cocok(x, url));
    if (!r) throw new TypeError(`fetch failed (tidak ada rute palsu untuk ${url})`);
    if (r.lempar) throw r.lempar;
    const teks = typeof r.body === "string" ? r.body : r.body === undefined ? "" : JSON.stringify(r.body);
    const headers = new Headers(r.headers);
    if (!headers.has("content-type")) {
      headers.set("content-type", typeof r.body === "object" ? "application/json" : "text/html; charset=UTF-8");
    }
    return new Response(teks, { status: r.status ?? 200, headers });
  });
  return { diminta, pulihkan: () => m.mock.restore() };
}
