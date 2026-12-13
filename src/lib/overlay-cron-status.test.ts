import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { overlayCronDegraded, overlayCronResponseStatus } from "./overlay-cron-status";

const ROOT = process.cwd();

describe("status HTTP cron overlay", () => {
  const okLayers = [{ ok: true }, { ok: true }];
  const maritimOk = { ok: 25, failed: 0 };

  it("200 bila setiap lapisan dan maritim ok", () => {
    assert.equal(overlayCronResponseStatus({ layers: okLayers, maritime: maritimOk }), 200);
  });

  it("200 bila hanya sebagian kode maritim gagal", () => {
    assert.equal(
      overlayCronResponseStatus({ layers: okLayers, maritime: { ok: 24, failed: 1 } }),
      200,
    );
  });

  it("503 bila semua kode maritim gagal", () => {
    assert.equal(
      overlayCronResponseStatus({ layers: okLayers, maritime: { ok: 0, failed: 25 } }),
      503,
    );
  });

  it("503 bila satu lapisan gagal atau daftar lapisan kosong", () => {
    assert.equal(
      overlayCronResponseStatus({ layers: [{ ok: true }, { ok: false }], maritime: maritimOk }),
      503,
    );
    assert.equal(overlayCronResponseStatus({ layers: [], maritime: maritimOk }), 503);
  });

  it("degraded bila 200 tetapi peringatan atau sebagian kode maritim gagal", () => {
    assert.equal(overlayCronDegraded({ status: 200, warningsOk: false, maritimeFailed: 0 }), true);
    assert.equal(overlayCronDegraded({ status: 200, warningsOk: true, maritimeFailed: 2 }), true);
    assert.equal(overlayCronDegraded({ status: 200, warningsOk: true, maritimeFailed: 0 }), false);
    assert.equal(overlayCronDegraded({ status: 503, warningsOk: false, maritimeFailed: 3 }), false);
  });

  it("rute memakai helper dan tetap memuat daftar lapisan", () => {
    const route = readFileSync(path.join(ROOT, "src/app/api/cron/overlay-live/route.ts"), "utf8");
    assert.match(route, /overlayCronResponseStatus/);
    assert.match(route, /overlayCronDegraded/);
    assert.match(route, /maritime: \{ ok: maritime\.ok, failed: maritime\.failed \}/);
    assert.match(route, /layers: result\.layers/);
    assert.match(route, /failed: failed\.length/);
    assert.doesNotMatch(route, /OVERLAY_CRON_SECRET:\s*[0-9a-fA-F]{16,}/);
  });
});
