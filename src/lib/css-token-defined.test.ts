import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

// Uji manual 1 Des 2026: tab aktif Lampiran I memakai var(--fg) yang tidak pernah
// didefinisikan, sehingga teks tab tak terbaca. Token tema yang dipakai komponen harus ada di CSS.
const ROOT = path.join(process.cwd(), "src");
// Diset inline / oleh next/font / komponen animasi, bukan token tema.
const DIATUR_RUNTIME = new Set(["--font-sans", "--map-safe-area-bottom", "--shimmer-color", "--shiny-width", "--spread"]);

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

describe("CSS custom properties", () => {
  it("every var(--x) used in components is defined in a stylesheet", () => {
    const files = walk(ROOT);
    const defined = new Set<string>();
    for (const f of files.filter((f) => f.endsWith(".css"))) {
      for (const m of Array.from(readFileSync(f, "utf8").matchAll(/(--[a-zA-Z0-9-]+)\s*:/g))) defined.add(m[1]);
    }
    const missing = new Set<string>();
    for (const f of files.filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts"))) {
      for (const m of Array.from(readFileSync(f, "utf8").matchAll(/var\((--[a-zA-Z0-9-]+)/g))) {
        if (!defined.has(m[1]) && !DIATUR_RUNTIME.has(m[1])) missing.add(`${m[1]} (${path.relative(ROOT, f)})`);
      }
    }
    assert.deepEqual(Array.from(missing), []);
  });
});
