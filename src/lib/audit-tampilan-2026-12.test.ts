import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, it } from "node:test";

const root = process.cwd();

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full));
    else if (/\.(tsx|ts)$/.test(name) && !/\.test\.ts$/.test(name)) out.push(full);
  }
  return out;
}

const SOURCES = sourceFiles(join(root, "src")).map((full) => ({
  rel: relative(root, full),
  text: readFileSync(full, "utf8"),
}));

function channel(value: number) {
  const n = value / 255;
  return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
}

function contrast(fg: string, bg: string) {
  const parse = (hex: string) => {
    const n = hex.replace("#", "");
    return [0, 2, 4].map((i) => channel(parseInt(n.slice(i, i + 2), 16)));
  };
  const lum = (rgb: number[]) => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  const [a, b] = [lum(parse(fg)), lum(parse(bg))];
  const [hi, lo] = a >= b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

describe("Audit tampilan Desember 2026", () => {
  it("does not put a Tailwind opacity modifier on a var() colour, which Tailwind 3 drops", () => {
    // `bg-[var(--x)]/95` emits no CSS at all in Tailwind 3. Use
    // `bg-[color:color-mix(in_srgb,var(--x)_95%,transparent)]` instead.
    const pattern = /-\[var\(--[a-z0-9-]+\)\]\/\d+/g;
    const hits = SOURCES.flatMap(({ rel, text }) =>
      Array.from(text.matchAll(pattern)).map((m) => `${rel}: ${m[0]}`)
    );
    assert.deepEqual(hits, []);
  });

  it("does not use surface tokens as text colour", () => {
    // These tokens are #e8e8e8 / #2a2a2a or a pale red tint: near-invisible as text.
    const pattern =
      /(?<![\w-])(?:[a-z-]+:)*text-\[var\(--(?:accent-soft|accent-dim|bg-muted|muted|border|primary-dim|danger-dim|warn-dim|info-dim)\)\]/g;
    const hits = SOURCES.flatMap(({ rel, text }) =>
      Array.from(text.matchAll(pattern)).map((m) => `${rel}: ${m[0]}`)
    );
    assert.deepEqual(hits, []);
  });

  it("uses the link red, not --primary, for text on --primary-dim", () => {
    assert.ok(contrast("#c8102e", "#f4d6db") < 4.5);
    assert.ok(contrast("#8e1224", "#f4d6db") >= 4.5);
    const hits = SOURCES.flatMap(({ rel, text }) =>
      text
        .split("\n")
        .filter(
          (line) =>
            (/(?<!:)bg-\[var\(--primary-dim\)\]/.test(line) && /(?<!:)text-\[var\(--primary\)\]/.test(line)) ||
            (/hover:bg-\[var\(--primary-dim\)\]/.test(line) && /hover:text-\[var\(--primary\)\]/.test(line))
        )
        .map((line) => `${rel}: ${line.trim().slice(0, 80)}`)
    );
    assert.deepEqual(hits, []);
  });

  it("lifts danger text to a readable red in the dark theme", () => {
    const css = read("src/app/globals.css");
    assert.ok(contrast("#c8102e", "#1a1a1a") < 4.5);
    assert.ok(contrast("#f25563", "#1a1a1a") >= 4.5);
    assert.ok(contrast("#f25563", "#3a0610") >= 4.5);
    assert.match(css, /html\[data-theme="dark"\] \.text-\\\[var\\\(--danger\\\)\\\] \{\s*color: #f25563;/);
  });

  it("keeps the guide tour highlight visible", () => {
    const css = read("src/app/globals.css");
    assert.match(css, /\.panduan-tour-highlight \{\s*outline: 2px solid var\(--eyebrow\);/);
  });

  it("keeps stat units at full colour and idle ops cards legible", () => {
    const primitives = read("src/components/beranda/primitives.tsx");
    assert.doesNotMatch(primitives, /adjunct \?\? "opacity-/);
    const ops = read("src/components/admin/OpsDashboard.tsx");
    assert.doesNotMatch(ops, /idle \? "opacity-/);
  });

  it("keeps the staff role badge out of the truncated name line", () => {
    const shell = read("src/components/admin/AdminShell.tsx");
    assert.doesNotMatch(shell, /<p className="mb-3 truncate px-2 text-sm">\s*\{profile\.displayName/);
  });

  it("gives the icon-only account button a name on small screens", () => {
    const menu = read("src/components/admin/AuthMenu.tsx");
    assert.match(menu, /<span className="sr-only sm:hidden">\{t\("account"\)\}<\/span>/);
  });

  it("gives the staff sign-in link a visible button on the ink card", () => {
    const cta = read("src/components/beranda/MasukCta.tsx");
    assert.match(cta, /href="\/admin\/login"\s*className="[^"]*bg-\[var\(--paper\)\][^"]*text-\[var\(--ink\)\]/);
  });
});
