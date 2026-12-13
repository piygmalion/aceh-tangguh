import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CSP_HEADER_VALUE, CSP_DIRECTIVES } from "../../../../security/csp.mjs";
import { POST } from "./route";

function req(body: string) {
  return new Request("http://localhost/api/csp-report", { method: "POST", body });
}

describe("CSP Report-Only", () => {
  it("kebijakan melapor ke /api/csp-report dan menutup object/base", () => {
    assert.match(CSP_HEADER_VALUE, /report-uri \/api\/csp-report/);
    assert.deepEqual(CSP_DIRECTIVES["object-src"], ["'none'"]);
    assert.match(CSP_HEADER_VALUE, /worker-src 'self' blob:/);
  });

  it("mencatat satu baris tanpa query string", async (t) => {
    const warn = t.mock.method(console, "warn", () => {});
    const res = await POST(
      req(JSON.stringify({ "csp-report": {
        "document-uri": "https://aceh-tangguh.vercel.app/id/lapor?nik=123",
        "effective-directive": "connect-src",
        "blocked-uri": "https://contoh.invalid/x?token=rahasia",
      } })),
    );
    assert.equal(res.status, 204);
    assert.equal(warn.mock.callCount(), 1);
    const line = String(warn.mock.calls[0].arguments[0]);
    assert.match(line, /connect-src memblokir https:\/\/contoh\.invalid\/x di https:\/\/aceh-tangguh\.vercel\.app\/id\/lapor$/);
    assert.doesNotMatch(line, /nik=|token=/);
  });

  it("karakter baris baru di laporan tidak memecah baris log", async (t) => {
    const warn = t.mock.method(console, "warn", () => {});
    await POST(req(JSON.stringify({ "csp-report": {
      "document-uri": "https://aceh-tangguh.vercel.app/id",
      "effective-directive": "img-src\n[csp] palsu",
      "blocked-uri": "https://contoh.invalid/a\r\nb",
    } })));
    const line = String(warn.mock.calls[0].arguments[0]);
    assert.doesNotMatch(line, /[\r\n]/);
  });

  it("isi rusak atau terlalu besar diabaikan tanpa log", async (t) => {
    const warn = t.mock.method(console, "warn", () => {});
    assert.equal((await POST(req("bukan json"))).status, 204);
    assert.equal((await POST(req("x".repeat(9000)))).status, 204);
    assert.equal(warn.mock.callCount(), 0);
  });
});
