import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/**
 * axe di halaman publik utama. Hanya pelanggaran "serious" dan "critical"
 * yang menggagalkan tes; sisanya dicetak sebagai catatan.
 */
const HALAMAN = [
  "/id",
  "/en",
  "/id/peta",
  "/id/lapor",
  "/id/lapor/kejadian",
  "/id/admin/login",
  "/id/brief/2000-01-01",
  "/id/aksesibilitas",
];

for (const jalur of HALAMAN) {
  for (const tema of ["dark", "light"] as const) {
    test(`axe ${jalur} (${tema})`, async ({ page }) => {
      await page.addInitScript((t) => {
        try {
          window.localStorage.setItem("at-theme", t);
        } catch {
          /* penyimpanan diblokir: tema bawaan */
        }
      }, tema);
      await page.goto(jalur);
      await expect(page.locator("html")).toHaveAttribute("data-theme", tema);
      await expect(page.locator("main, [role=main], canvas.maplibregl-canvas").first()).toBeVisible();
      // Beri waktu animasi masuk selesai agar kontras dihitung di keadaan akhir.
      await page.waitForTimeout(1_500);

      const hasil = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        // Kanvas MapLibre bukan konten teks.
        .exclude(".maplibregl-canvas")
        .analyze();

      const berat = hasil.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      const ringan = hasil.violations.filter((v) => !berat.includes(v));
      for (const v of ringan) console.log(`[axe catatan] ${jalur} ${tema} ${v.id}: ${v.nodes.length} node`);

      const ringkas = berat.map((v) => ({
        id: v.id,
        impact: v.impact,
        node: v.nodes.slice(0, 3).map((n) => `${n.target.join(" ")} :: ${n.failureSummary?.split("\n")[1] ?? ""}`),
      }));
      expect(ringkas, JSON.stringify(ringkas, null, 2)).toEqual([]);
    });
  }
}
