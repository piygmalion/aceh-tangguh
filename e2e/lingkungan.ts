import { expect, type APIRequestContext, type Page } from "@playwright/test";

/**
 * Ref proyek Supabase produksi. Ref ini sudah publik (ada di bundle klien),
 * dipakai di sini hanya sebagai daftar tolak untuk alur yang menulis data.
 */
export const REF_PRODUKSI = (process.env.E2E_REF_PRODUKSI ?? "whojoxrbcdyotrpolgav")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

export const lawanPreview = Boolean(process.env.E2E_BASE_URL);

/** Build lokal CI memakai Supabase yang tidak terjangkau, jadi data jatuh ke fixture. */
export const harapkanFixture = process.env.E2E_HARAPKAN_FIXTURE === "1";

export function izinTulis(): string | null {
  if (process.env.E2E_IZINKAN_TULIS !== "1") return "E2E_IZINKAN_TULIS bukan 1";
  if (!lawanPreview) return "alur tulis hanya untuk preview dengan Supabase non-produksi (E2E_BASE_URL)";
  return null;
}

export type Staf = { email: string; password: string; kodeKab: string; namaKab: string };

/** Akun admin_kabkota uji di Supabase non-produksi. Tanpa ini alur staf dilewati. */
export function stafKab(): Staf | null {
  const email = process.env.E2E_STAF_KAB_EMAIL?.trim();
  const password = process.env.E2E_STAF_KAB_PASSWORD;
  const kodeKab = process.env.E2E_STAF_KAB_KODE?.trim();
  const namaKab = process.env.E2E_STAF_KAB_NAMA?.trim();
  if (!email || !password || !kodeKab || !namaKab) return null;
  return { email, password, kodeKab, namaKab };
}

/**
 * Penjaga: tolak bila halaman target memuat ref Supabase produksi di skrip
 * kliennya. NEXT_PUBLIC_SUPABASE_URL di-inline saat build, jadi bundle
 * menunjukkan proyek mana yang dipakai deployment ini.
 */
export async function pastikanBukanProduksi(page: Page, request: APIRequestContext) {
  await page.goto("/id/admin/login");
  const srcs = await page.$$eval("script[src]", (els) =>
    els.map((el) => (el as HTMLScriptElement).src)
  );
  const inline = await page.$$eval("script:not([src])", (els) =>
    els.map((el) => el.textContent ?? "").join("\n")
  );
  let isi = inline;
  for (const src of srcs) {
    const res = await request.get(src);
    if (res.ok()) isi += "\n" + (await res.text());
  }
  for (const ref of REF_PRODUKSI) {
    expect(
      isi.includes(ref),
      `Deployment ini memakai Supabase produksi (${ref}). Alur tulis dihentikan.`
    ).toBe(false);
  }
  expect(isi.includes(".supabase.co"), "URL Supabase tidak ditemukan di bundle; penjaga tidak bisa memastikan target").toBe(true);
}

export async function masukStaf(page: Page, staf: Staf) {
  await page.goto("/id/admin/login");
  await page.locator("#login-email").fill(staf.email);
  await page.locator("#login-password").fill(staf.password);
  await page.getByRole("button", { name: /masuk/i }).click();
  await page.waitForURL(/\/id\/admin(?!\/login)/, { timeout: 30_000 });
}

/** Tanggal WIB hari ini, format YYYY-MM-DD. */
export function hariIniWib(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}
