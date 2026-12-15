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

// Staff console pass (logged in with a test super_admin, 20 pages, desktop + 390px).
describe("a11y audit 2026-12-15: staff console", () => {
  it("wide admin tables scroll inside a focusable, labelled region (WCAG 2.1.1)", () => {
    for (const f of [
      "src/components/sik/KejadianOpsList.tsx",
      "src/components/sik/SdbKatalogList.tsx",
      "src/components/admin/DatabaseExplorer.tsx",
      "src/components/anggaran/AnggaranDashboard.tsx",
      "src/components/admin/DailyBriefManager.tsx",
      "src/components/admin/CmsPublikasiManager.tsx",
      "src/components/admin/CmsKejadianManager.tsx",
    ]) {
      for (const tag of read(f).match(/<div className="[^"]*overflow-x-auto[^"]*"[^>]*>/g) ?? []) {
        assert.match(tag, /tabIndex=\{0\} role="region" aria-label=/, `${f}: ${tag}`);
      }
    }
  });

  it("CMS grid columns can shrink so the 390px layout does not scroll sideways (WCAG 1.4.10)", () => {
    for (const f of ["src/components/admin/CmsPublikasiManager.tsx", "src/components/admin/CmsKejadianManager.tsx"]) {
      assert.match(read(f), /lg:grid-cols-\[1fr_22rem\] \[&>\*\]:min-w-0/);
    }
  });

  it("filter selects have names and ops cards use their visible text", () => {
    const stats = read("src/components/sik/OperationalStatsSection.tsx");
    assert.match(stats, /aria-label="Tahun"/);
    assert.match(stats, /aria-label="Jenis bencana"/);
    assert.match(read("src/components/sik/KejadianOpsList.tsx"), /aria-label=\{t\("opsStatusAria"\)\}/);
    assert.doesNotMatch(read("src/components/admin/OpsDashboard.tsx"), /aria-label=\{t\("opsDashOpenAria"/);
  });

  it("master and publik pages have an h1; R3P dots have a 24px hit area", () => {
    assert.match(read("src/app/[locale]/admin/(console)/sik/master/page.tsx"), /<h1 className="sr-only">/);
    assert.match(read("src/app/[locale]/admin/(console)/sik/publik/page.tsx"), /<h1 className="sr-only">/);
    assert.match(read("src/components/R3PChartSection.tsx"), /inline-flex h-6 min-w-6/);
  });
});
