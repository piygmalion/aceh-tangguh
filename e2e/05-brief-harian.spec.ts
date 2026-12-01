import { expect, test } from "@playwright/test";
import { hariIniWib, izinTulis, masukStaf, pastikanBukanProduksi, type Staf } from "./lingkungan";

function stafBrief(): Staf | null {
  const email = process.env.E2E_STAF_BRIEF_EMAIL?.trim();
  const password = process.env.E2E_STAF_BRIEF_PASSWORD;
  if (!email || !password) return null;
  return { email, password, kodeKab: "", namaKab: "" };
}

test.describe("Alur 5: brief harian", () => {
  test("halaman brief terbuka untuk tanggal yang belum disusun, dengan pesan jelas", async ({ page }) => {
    await page.goto("/id/brief/2000-01-01");
    await expect(page.getByRole("heading", { level: 1, name: "Aceh Disaster Daily Brief" })).toBeVisible();
    await expect(page.getByText("Brief untuk tanggal ini belum disusun.")).toBeVisible();
  });

  test("API brief menolak tanggal tidak valid dan memberi 404 untuk yang belum ada", async ({ request }) => {
    expect((await request.get("/api/brief/bukan-tanggal")).status()).toBe(400);
    const kosong = await request.get("/api/brief/2000-01-01");
    expect(kosong.status()).toBe(404);
    expect(await kosong.json()).toMatchObject({ error: "not_found", briefDate: "2000-01-01" });
  });

  test("brief hari ini disusun lalu terbuka di /brief/[ymd]", async ({ page, request }) => {
    const tanpaTulis = izinTulis();
    test.skip(Boolean(tanpaTulis), tanpaTulis ?? "");
    const staf = stafBrief();
    test.skip(!staf, "Isi E2E_STAF_BRIEF_EMAIL dan _PASSWORD (akun dengan modul dailyBrief)");

    await pastikanBukanProduksi(page, request);
    await masukStaf(page, staf!);

    // send: false, jadi tidak ada WhatsApp yang terkirim ke pelanggan.
    const asal = new URL(page.url()).origin;
    const res = await page.request.post("/api/admin/daily-brief/briefs", {
      data: { force: true, send: false },
      headers: { origin: asal },
    });
    expect(res.status(), await res.text()).toBe(200);
    const { briefDate } = (await res.json()) as { briefDate: string };
    expect(briefDate).toBe(hariIniWib());

    await page.goto(`/id/brief/${briefDate}`);
    await expect(page.getByText(briefDate)).toBeVisible();
    await expect(page.getByText("Brief untuk tanggal ini belum disusun.")).toHaveCount(0);
  });
});
