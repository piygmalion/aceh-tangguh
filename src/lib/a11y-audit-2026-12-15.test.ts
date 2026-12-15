import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";

const read = (p: string) => readFileSync(p, "utf8");

// Guards for the WCAG 2.2 audit of 2026-12-15 (axe + keyboard pass on production).
describe("a11y audit 2026-12-15", () => {
  it("layout renders a skip link to #konten before anything else in body", () => {
    const src = read("src/app/[locale]/layout.tsx");
    const body = src.indexOf("<body");
    const skip = src.indexOf('href="#konten"');
    const banner = src.indexOf("<NextIntlClientProvider", body);
    assert.ok(skip > body && skip < banner, "skip link must be the first element in <body>");
    assert.match(read("src/app/globals.css"), /\.skip-link:focus/);
    for (const loc of ["id", "en"]) {
      const nav = JSON.parse(read(`messages/${loc}.json`)).nav;
      assert.equal(typeof nav.skipToContent, "string");
    }
  });

  it("every <main> is the skip-link target", () => {
    const files = execSync("grep -rl '<main' src --include=*.tsx", { encoding: "utf8" })
      .trim()
      .split("\n")
      .filter((f) => f !== "src/app/not-found.tsx");
    assert.ok(files.length > 10);
    for (const f of files) {
      for (const tag of read(f).match(/<main\b[^>]*>/g) ?? []) {
        assert.match(tag, /id="konten"/, `${f}: ${tag}`);
      }
    }
    assert.match(read("src/components/map/MapWorkspace.tsx"), /<main id="konten"/);
    assert.match(read("src/components/admin/AdminShell.tsx"), /<main id="konten"/);
  });

  it("emergency strip is a labelled region (content inside a landmark)", () => {
    assert.match(read("src/components/EmergencyStrip.tsx"), /data-emergency-strip\s+role="region"\s+aria-label=/);
  });

  it("warning cards and layer handle keep their visible text as the accessible name", () => {
    assert.doesNotMatch(read("src/components/beranda/PeringatanBento.tsx"), /ariaKartu/);
    assert.doesNotMatch(read("src/components/map/MapToolbar.tsx"), /toolbarOpen/);
  });

  it("slideshow dots have a 24px hit area (WCAG 2.5.8)", () => {
    assert.match(read("src/components/publikasi/KegiatanSlideshow.tsx"), /inline-flex h-6 min-w-6/);
  });

  it("root 404 page has a title and a main landmark", () => {
    const src = read("src/app/not-found.tsx");
    assert.match(src, /title:/);
    assert.match(src, /<main>/);
  });
});
