import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import { buttonVariants } from "../components/ui/button";

const ROOT = path.resolve(__dirname, "../..");
const css = readFileSync(path.join(ROOT, "src/app/globals.css"), "utf8");

function token(block: "light" | "dark", name: string): string {
  const start = block === "light" ? css.indexOf(":root,") : css.indexOf('html[data-theme="dark"]');
  const body = css.slice(start, css.indexOf("}", start));
  const m = body.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (m) return m[1];
  if (block === "dark") return token("light", name);
  throw new Error(`token --${name} tidak ditemukan`);
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

describe("Button aksesibel (Peudeung v2)", () => {
  it("does not rely on opacity modifiers that Tailwind cannot emit for var() colours", () => {
    for (const variant of ["default", "secondary", "outline", "ghost", "link", "accent", "destructive"] as const) {
      const cls = buttonVariants({ variant });
      assert.equal(/(bg|text|border)-(primary|secondary|accent)\/\d+/.test(cls), false, `${variant}: ${cls}`);
    }
    assert.match(buttonVariants({ variant: "default" }), /hover:bg-\[var\(--primary-hover\)\]/);
    assert.match(buttonVariants({ variant: "default" }), /active:bg-\[var\(--primary-pressed\)\]/);
  });

  it("draws focus with an outline that survives forced-colors mode", () => {
    const cls = buttonVariants();
    assert.match(cls, /focus-visible:outline-2/);
    assert.match(cls, /focus-visible:outline-\[var\(--ring\)\]/);
    assert.equal(/focus-visible:outline-none/.test(cls), false);
    assert.match(cls, /forced-colors:border/);
  });

  it("gives every size at least 44px on coarse pointers and 36px otherwise", () => {
    for (const size of ["default", "sm", "icon"] as const) {
      assert.match(buttonVariants({ size }), /\[@media\(pointer:coarse\)\]:min-h-11/, size);
    }
    assert.match(buttonVariants({ size: "icon" }), /\[@media\(pointer:coarse\)\]:min-w-11/);
    assert.match(buttonVariants({ size: "lg" }), /\bh-11\b/);
    assert.match(buttonVariants({ size: "sm" }), /\bh-9\b/);
  });

  it("honours reduced motion", () => {
    assert.match(buttonVariants(), /motion-reduce:transition-none/);
  });

  it("gives secondary a visible edge and link a non-colour cue", () => {
    assert.match(buttonVariants({ variant: "secondary" }), /border border-input/);
    for (const theme of ["light", "dark"] as const) {
      assert.ok(contrast(token(theme, "input"), token(theme, "bg")) >= 3, `--input on --bg (${theme})`);
    }
    const link = buttonVariants({ variant: "link" });
    assert.match(link, /text-\[var\(--link\)\]/);
    assert.match(link, /(^|\s)underline(\s|$)/);
  });

  it("keeps text contrast at 4.5:1 or more in both themes", () => {
    const pairs: [string, string, string][] = [
      ["primary-fg", "primary", "default"],
      ["primary-fg", "primary-hover", "default hover"],
      ["accent-fg", "accent", "accent"],
      ["accent-fg", "accent-hover", "accent hover"],
      ["link", "bg", "link"],
      ["destructive", "danger-dim", "destructive hover"],
      ["secondary-foreground", "secondary", "secondary"],
    ];
    for (const theme of ["light", "dark"] as const) {
      for (const [fg, bg, label] of pairs) {
        const ratio = contrast(token(theme, fg), token(theme, bg));
        assert.ok(ratio >= 4.5, `${label} (${theme}): ${ratio.toFixed(2)}`);
      }
    }
  });
});
