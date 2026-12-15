import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(p, "utf8");

// WCAG 2.2.2 (A): konten yang bergerak sendiri lebih dari 5 detik harus bisa dijeda.
describe("slideshow kegiatan bisa dijeda", () => {
  const src = read("src/components/publikasi/KegiatanSlideshow.tsx");

  it("autoplay berhenti saat dijeda", () => {
    assert.match(src, /if \(paused \|\| reducedMotion \|\| hovering/);
  });

  it("tombol Jeda/Putar berada di luar tablist dan bernama dari pesan", () => {
    assert.match(src, /onClick=\{\(\) => setPaused\(\(p\) => !p\)\}/);
    assert.match(src, /aria-label=\{paused \? t\("kegiatanPlay"\) : t\("kegiatanPause"\)\}/);
    assert.ok(src.indexOf("data-kegiatan-autoplay") < src.indexOf('role="tablist"'));
    for (const loc of ["id", "en"]) {
      const pub = JSON.parse(read(`messages/${loc}.json`)).publikasi;
      assert.equal(typeof pub?.kegiatanPause, "string", `${loc}: publikasi.kegiatanPause`);
      assert.equal(typeof pub?.kegiatanPlay, "string", `${loc}: publikasi.kegiatanPlay`);
    }
  });
});
