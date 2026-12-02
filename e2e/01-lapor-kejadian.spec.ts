import { expect, test } from "@playwright/test";
import { izinTulis, pastikanBukanProduksi } from "./lingkungan";
import { isiDanKirimLaporan, kotakBerhasil } from "./laporan";

test.describe("Alur 1: warga melapor kejadian", () => {
  test("tanpa lokasi pilihan pelapor, formulir tidak lanjut dari langkah Lokasi", async ({ page }) => {
    await page.goto("/id/lapor/kejadian");
    await expect(page.locator("#gps-latitude")).toHaveValue("");
    await expect(page.locator("#gps-kabupaten")).toHaveValue("");

    await page.getByRole("button", { name: "Lanjut" }).click();
    await expect(page.getByText("Tandai lokasi kejadian dulu")).toBeVisible();
    await expect(page.locator("#gps-latitude")).toBeVisible();

    // Penanda langkah juga tidak boleh melompati pemeriksaan lokasi.
    await page.getByRole("listitem").filter({ hasText: "Pelapor" }).click();
    await expect(page.locator("#reporter-nik")).toHaveCount(0);

    await page.locator("#gps-latitude").fill("3.25");
    await page.locator("#gps-longitude").fill("97.2");
    await page.getByRole("button", { name: "Lanjut" }).click();
    await expect(page.getByText("Pilih kabupaten / kota lokasi kejadian.")).toBeVisible();
  });

  test("NIK tidak 16 digit ditahan di peramban tanpa memanggil API", async ({ page }) => {
    let terkirim = false;
    await page.route("**/api/laporan/upload", (route) =>
      route.fulfill({ json: { path: "kejadian/e2e/bukti.png" } })
    );
    await page.route("**/api/laporan/kejadian", (route) => {
      terkirim = true;
      return route.abort();
    });

    await isiDanKirimLaporan(page, { nik: "1234" });

    // Validasi bawaan peramban (pattern \d{16}) menahan kirim sebelum JS.
    const nik = page.locator("#reporter-nik");
    expect(await nik.evaluate((el: HTMLInputElement) => el.validity.patternMismatch)).toBe(true);
    expect(await nik.evaluate((el: HTMLInputElement) => el.validationMessage)).not.toBe("");
    await expect(kotakBerhasil(page)).toHaveCount(0);
    expect(terkirim).toBe(false);
  });

  test("laporan dengan foto terkirim dan nomor laporan tampil", async ({ page, request }) => {
    const tanpaTulis = izinTulis();
    if (tanpaTulis) {
      // Tanpa izin tulis: API dibalas tiruan. Yang diuji kontrak UI: foto ikut
      // terkirim, persetujuan terkirim, dan nomor laporan tampil (B-P6-01).
      await page.route("**/api/laporan/upload", (route) =>
        route.fulfill({ json: { path: "kejadian/e2e/bukti.png" } })
      );
      await page.route("**/api/laporan/kejadian", async (route) => {
        const body = route.request().postDataJSON();
        expect(body.jawaban.foto).toEqual(["kejadian/e2e/bukti.png"]);
        expect(body.consent).toBe(true);
        await route.fulfill({ status: 201, json: { nomor_laporan: "LK-E2E-0001" } });
      });
    } else {
      await pastikanBukanProduksi(page, request);
    }

    await isiDanKirimLaporan(page);

    const kotak = kotakBerhasil(page);
    await expect(kotak).toBeVisible();
    await expect(kotak.locator("p.font-mono")).toHaveText(tanpaTulis ? "LK-E2E-0001" : /\S{4,}/);
  });

  test("galat server tampil, bukan diam", async ({ page }) => {
    await page.route("**/api/laporan/upload", (route) =>
      route.fulfill({ json: { path: "kejadian/e2e/bukti.png" } })
    );
    await page.route("**/api/laporan/kejadian", (route) =>
      route.fulfill({ status: 500, json: { error: "gagal" } })
    );
    await isiDanKirimLaporan(page);
    await expect(kotakBerhasil(page)).toHaveCount(0);
    await expect(page.locator("[data-slot=field-error], [role=alert]").first()).toBeVisible();
  });
});
