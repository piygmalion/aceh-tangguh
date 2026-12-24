import { expect, test } from "@playwright/test";
import { harapkanFixture } from "./lingkungan";

const BANNER_FIXTURE = /Mode luring: menampilkan salinan data terakhir/;

test.describe("Alur 4: peta publik", () => {
  test("basemap dan lapisan overlay termuat", async ({ page }) => {
    const ubin: number[] = [];
    page.on("response", (r) => {
      if (/\.pmtiles(\?|$)/.test(r.url())) ubin.push(r.status());
    });
    const penanda = page.waitForResponse((r) => r.url().includes("/api/layers/markers"));

    await page.goto("/id/peta");
    await expect(page.locator("canvas.maplibregl-canvas")).toBeVisible();
    expect((await penanda).status()).toBe(200);

    // Ubin basemap (PMTiles) diminta dan dilayani, bukan peta kosong.
    await expect.poll(() => ubin.length, { timeout: 30_000 }).toBeGreaterThan(0);
    expect(ubin.every((s) => s === 200 || s === 206), `status ubin: ${ubin.join(",")}`).toBe(true);

    // Kontrol lapisan: kotak centang lapisan dan tombol pembuka daftar jenis.
    await expect(page.getByRole("checkbox", { name: "Kejadian bencana" })).toBeVisible();
    const jenis = page.getByRole("button", { name: "Jenis bencana" });
    await expect(jenis).toHaveAttribute("aria-expanded", "false");
    await jenis.click();
    await expect(jenis).toHaveAttribute("aria-expanded", "true");
  });

  test("banner mode offline muncul saat Supabase tidak tersedia", async ({ page }) => {
    test.skip(!harapkanFixture, "Hanya untuk build lokal tanpa Supabase (E2E_HARAPKAN_FIXTURE=1)");
    await page.goto("/id/peta");
    await expect(page.getByRole("status").filter({ hasText: BANNER_FIXTURE })).toBeVisible();
    await expect(page.locator("canvas.maplibregl-canvas")).toBeVisible();
  });

  test("tanpa Supabase gagal, banner offline tidak tampil", async ({ page }) => {
    test.skip(harapkanFixture, "Build lokal memang memakai fixture");
    await page.goto("/id/peta");
    await expect(page.locator("canvas.maplibregl-canvas")).toBeVisible();
    await expect(page.getByText(BANNER_FIXTURE)).toHaveCount(0);
  });

  test("API penanda gagal tidak membuat peta kosong", async ({ page }) => {
    await page.route("**/api/layers/markers**", (route) => route.abort("connectionrefused"));
    const galatHalaman: string[] = [];
    page.on("pageerror", (e) => galatHalaman.push(e.message));

    await page.goto("/id/peta");
    await expect(page.locator("canvas.maplibregl-canvas")).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "Kejadian bencana" })).toBeVisible();
    expect(galatHalaman).toEqual([]);
  });
});
