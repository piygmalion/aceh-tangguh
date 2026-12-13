import { defineTool } from "eve/tools";
import { z } from "zod";

import { HOST_BOLEH_DICEK } from "../lib/konfigurasi";

export default defineTool({
  description:
    "Uji satu URL sumber data dari server penjaga (region Vercel sin1, sama dengan aplikasi) dengan GET. Dipakai untuk membedakan sumber hulu mati, diblokir (misalnya tantangan Cloudflare `cf-mitigated: challenge`), atau format berubah. Hanya host dalam daftar izin; tanpa header rahasia.",
  inputSchema: z.object({
    url: z.string().url(),
  }),
  label: { start: ({ url }) => `Uji ${new URL(url).host}` },
  async execute({ url }) {
    const target = new URL(url);
    if (target.protocol !== "https:") throw new Error("Hanya https yang boleh diuji");
    if (!(HOST_BOLEH_DICEK as readonly string[]).includes(target.hostname)) {
      throw new Error(`Host ${target.hostname} tidak ada di daftar izin: ${HOST_BOLEH_DICEK.join(", ")}`);
    }
    const mulai = Date.now();
    try {
      const response = await fetch(target, {
        headers: { "user-agent": "AcehTangguh/0.1 (+https://github.com/piygmalion/aceh-tangguh; penjaga)" },
        redirect: "manual",
        signal: AbortSignal.timeout(20_000),
      });
      const isi = await response.text();
      return {
        url: target.toString(),
        status: response.status,
        durasi_ms: Date.now() - mulai,
        content_type: response.headers.get("content-type"),
        location: response.headers.get("location"),
        cf_mitigated: response.headers.get("cf-mitigated"),
        server: response.headers.get("server"),
        ukuran_byte: isi.length,
        cuplikan: isi.slice(0, 400),
      };
    } catch (error) {
      return {
        url: target.toString(),
        status: null,
        durasi_ms: Date.now() - mulai,
        galat: error instanceof Error ? error.message : String(error),
      };
    }
  },
});
