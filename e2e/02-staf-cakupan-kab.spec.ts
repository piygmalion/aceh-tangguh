import { expect, test } from "@playwright/test";
import { masukStaf, stafKab } from "./lingkungan";

type BarisKejadian = { kabupaten?: string | null; kode_kabupaten?: string | null };

test.describe("Alur 2: staf hanya melihat kabupatennya", () => {
  test("tanpa sesi, dasbor SIK mengarah ke halaman masuk dan API menolak", async ({ page, request }) => {
    await page.goto("/id/admin/sik/kejadian");
    await expect(page).toHaveURL(/\/id\/admin\/login/);
    await expect(page.locator("#login-email")).toBeVisible();

    const res = await request.get("/api/sik/kejadian");
    expect(res.status()).toBe(401);
  });

  test("admin kab melihat kejadian kab sendiri saja", async ({ page }) => {
    const staf = stafKab();
    test.skip(!staf, "Isi E2E_STAF_KAB_EMAIL, _PASSWORD, _KODE, _NAMA (akun Supabase non-produksi)");

    await masukStaf(page, staf!);

    const muat = page.waitForResponse((r) => r.url().includes("/api/sik/kejadian?") && r.request().method() === "GET");
    await page.goto("/id/admin/sik/kejadian");
    const res = await muat;
    expect(res.status()).toBe(200);
    const json = (await res.json()) as { items?: BarisKejadian[] };
    const baris = json.items ?? [];
    expect(baris.length, "Seed minimal satu kejadian di kab akun uji").toBeGreaterThan(0);

    const milikSendiri = (b: BarisKejadian) =>
      b.kode_kabupaten === staf!.kodeKab ||
      (b.kabupaten ?? "").toLowerCase() === staf!.namaKab.toLowerCase();
    for (const b of baris) expect(milikSendiri(b), JSON.stringify(b)).toBe(true);

    // Filter kab lain lewat URL tetap tidak membuka data kab lain.
    const lain = await page.request.get("/api/sik/kejadian?kabupaten=Pidie");
    expect(lain.status()).toBe(200);
    const jsonLain = (await lain.json()) as { items?: BarisKejadian[] };
    for (const b of jsonLain.items ?? []) expect(milikSendiri(b), JSON.stringify(b)).toBe(true);
  });
});
