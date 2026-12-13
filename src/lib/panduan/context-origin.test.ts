import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loadGuideContext } from "./context";
import type { GuideMatch } from "./types";

const match = { intent: "peringatan", query: "peringatan dini" } as unknown as GuideMatch;

describe("P8-04: konteks live Tanggapi di server", () => {
  it("tanpa origin, fetch relatif di Node gagal dan konteks tertunda (perilaku lama)", async () => {
    const ctx = await loadGuideContext(match, "id", ["peringatan"]);
    assert.deepEqual(ctx.failed, ["peringatan"]);
  });

  it("dengan origin permintaan, URL dibuat absolut", async (t) => {
    const diminta: string[] = [];
    t.mock.method(globalThis, "fetch", async (input: string | URL) => {
      diminta.push(String(input));
      return new Response("{}", { status: 503 });
    });
    await loadGuideContext(match, "id", ["peringatan", "weather"], "https://aceh-tangguh.vercel.app");
    assert.deepEqual(diminta.sort(), [
      "https://aceh-tangguh.vercel.app/api/peringatan-dini",
      "https://aceh-tangguh.vercel.app/api/weather",
    ]);
  });
});
