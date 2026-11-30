import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { klaimLaluTulis } from "./klaim";

function spy() {
  const calls: string[] = [];
  return { calls, mark: (name: string) => calls.push(name) };
}

describe("klaimLaluTulis (P2-05)", () => {
  it("does not write when the claim fails", async () => {
    const s = spy();
    const result = await klaimLaluTulis({
      klaim: async () => (s.mark("klaim"), false),
      tulis: async () => (s.mark("tulis"), "k-1"),
      lepas: async () => void s.mark("lepas"),
    });
    assert.deepEqual(result, { ok: false, reason: "sudah_diklaim" });
    assert.deepEqual(s.calls, ["klaim"]);
  });

  it("releases the claim when the write throws", async () => {
    const s = spy();
    const result = await klaimLaluTulis({
      klaim: async () => (s.mark("klaim"), true),
      tulis: async () => {
        s.mark("tulis");
        throw new Error("insert failed");
      },
      lepas: async () => void s.mark("lepas"),
    });
    assert.deepEqual(result, { ok: false, reason: "tulis_gagal" });
    assert.deepEqual(s.calls, ["klaim", "tulis", "lepas"]);
  });

  it("releases the claim when the write returns null", async () => {
    const s = spy();
    const result = await klaimLaluTulis({
      klaim: async () => true,
      tulis: async () => null,
      lepas: async () => void s.mark("lepas"),
    });
    assert.deepEqual(result, { ok: false, reason: "tulis_gagal" });
    assert.deepEqual(s.calls, ["lepas"]);
  });

  it("returns the written value without releasing", async () => {
    const s = spy();
    const result = await klaimLaluTulis({
      klaim: async () => true,
      tulis: async () => ({ id: "k-1" }),
      lepas: async () => void s.mark("lepas"),
    });
    assert.deepEqual(result, { ok: true, value: { id: "k-1" } });
    assert.deepEqual(s.calls, []);
  });
});
