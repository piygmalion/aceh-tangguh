import { expect, type Page } from "@playwright/test";

// PNG 1×1 piksel, cukup untuk lolos cek magic byte di /api/laporan/upload.
export const PNG_1PX = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

export type OpsiLaporan = {
  /** Nama kabupaten persis seperti di pilihan. Bawaan: pilihan pertama. */
  namaKab?: string;
  koordinat?: { lat: number; lon: number };
  nik?: string;
};

/** Isi formulir lapor kejadian sampai tombol kirim, lalu kirim. */
export async function isiDanKirimLaporan(page: Page, opsi: OpsiLaporan = {}) {
  await page.goto("/id/lapor/kejadian");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // Langkah 1: lokasi. Formulir tidak punya titik bawaan, jadi pelapor
  // selalu mengisi koordinat sendiri (di sini lewat kolom manual).
  const titik = opsi.koordinat ?? { lat: 5.55, lon: 95.32 };
  await page.locator("#gps-latitude").fill(String(titik.lat));
  await page.locator("#gps-longitude").fill(String(titik.lon));
  const kab = page.locator("#gps-kabupaten");
  await expect(kab.locator("option").nth(1)).toBeAttached();
  if (opsi.namaKab) {
    await kab.selectOption({ label: opsi.namaKab });
  } else {
    const nilai = await kab.locator("option").nth(1).getAttribute("value");
    await kab.selectOption(nilai!);
  }
  await page.getByRole("button", { name: "Lanjut" }).click();

  // Langkah 2: jenis banjir (bawaan) dan bukti foto wajib.
  await page.locator("#field-foto").setInputFiles({
    name: "bukti-e2e.png",
    mimeType: "image/png",
    buffer: PNG_1PX,
  });
  await expect(page.getByText("1 file terunggah")).toBeVisible();
  await page.getByRole("button", { name: "Lanjut" }).click();

  // Langkah 3: pelapor dan persetujuan.
  await page.locator("#reporter-nama").fill("Uji E2E");
  await page.locator("#reporter-nik").fill(opsi.nik ?? "1101010101010001");
  await page.locator("#reporter-telepon").fill("081200000000");
  await page.locator("#kejadian-consent").check();
  await page.getByRole("button", { name: /Kirim laporan kejadian/ }).click();
}

export function kotakBerhasil(page: Page) {
  return page.getByRole("status").filter({ hasText: "Laporan Anda sudah kami terima" });
}
