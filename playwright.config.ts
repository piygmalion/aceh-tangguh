import { defineConfig, devices } from "@playwright/test";

/**
 * E2E Aceh Tangguh (langkah 5 strategi pengujian).
 *
 * Tanpa E2E_BASE_URL: build lokal dijalankan dengan `next start` di port 3457.
 * Build itu harus dibuat dengan NEXT_PUBLIC_SUPABASE_URL yang tidak terjangkau
 * (lihat job e2e di ci.yml), sehingga aplikasi memakai fixture dan tidak
 * pernah menyentuh Supabase produksi.
 *
 * Dengan E2E_BASE_URL: dijalankan terhadap preview Vercel. Alur yang menulis
 * data hanya jalan bila E2E_IZINKAN_TULIS=1 dan penjaga di e2e/lingkungan.ts
 * memastikan preview tidak memakai proyek Supabase produksi.
 */
const baseURL = process.env.E2E_BASE_URL?.replace(/\/$/, "") || "http://127.0.0.1:3457";
const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET?.trim();

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    locale: "id-ID",
    timezoneId: "Asia/Jakarta",
    trace: "off",
    screenshot: "only-on-failure",
    extraHTTPHeaders: bypass
      ? { "x-vercel-protection-bypass": bypass, "x-vercel-set-bypass-cookie": "true" }
      : undefined,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        // Tanpa -H: dengan -H 127.0.0.1, Next mem-proxy ke localhost dan gagal (ECONNRESET).
        command: "node node_modules/next/dist/bin/next start -p 3457",
        url: "http://127.0.0.1:3457/id",
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
        env: { E2E: "1" },
      },
});
