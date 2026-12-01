import { expect, test } from "@playwright/test";
import { izinTulis, masukStaf, pastikanBukanProduksi, stafKab } from "./lingkungan";
import { isiDanKirimLaporan, kotakBerhasil } from "./laporan";

type FiturPeta = { id?: string | number; properties?: { layer?: string } };

test.describe("Alur 3: admin kab memvalidasi laporan, kejadian muncul di peta publik", () => {
  test("laporan warga diverifikasi menjadi kejadian aktif dan tampil di penanda publik", async ({
    page,
    request,
  }) => {
    const tanpaTulis = izinTulis();
    test.skip(Boolean(tanpaTulis), tanpaTulis ?? "");
    const staf = stafKab();
    test.skip(!staf, "Isi E2E_STAF_KAB_* (akun Supabase non-produksi)");
    test.setTimeout(180_000);

    await pastikanBukanProduksi(page, request);

    // Warga melapor di kab akun uji, dengan koordinat agar penanda bisa tampil.
    await isiDanKirimLaporan(page, {
      namaKab: staf!.namaKab,
      koordinat: { lat: 5.55, lon: 95.32 },
    });
    const nomor = (await kotakBerhasil(page).locator("p.font-mono").innerText()).trim();
    expect(nomor.length).toBeGreaterThan(3);

    // Admin kab memverifikasi laporan itu di moderasi.
    await masukStaf(page, staf!);
    await page.goto("/id/admin/moderasi");
    const baris = page.getByRole("row").filter({ hasText: nomor });
    await expect(baris).toBeVisible({ timeout: 30_000 });
    await baris.getByRole("button", { name: "Verifikasi menjadi kejadian" }).click();
    await page.waitForURL(/\/id\/admin\/sik\/kejadian\/[0-9a-f-]{36}/, { timeout: 30_000 });
    const kejadianId = page.url().match(/kejadian\/([0-9a-f-]{36})/)![1];

    // Kejadian aktif muncul di lapisan penanda peta publik (tanpa sesi).
    await expect
      .poll(
        async () => {
          const res = await request.get("/api/layers/markers?keys=disasterEvents", {
            headers: { cookie: "" },
          });
          if (!res.ok()) return false;
          const fc = (await res.json()) as { features?: FiturPeta[] };
          return (fc.features ?? []).some((f) => String(f.id) === `ops-${kejadianId}`);
        },
        { timeout: 120_000, intervals: [2_000, 5_000, 10_000] }
      )
      .toBe(true);
  });
});
