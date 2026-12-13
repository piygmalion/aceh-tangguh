import { NextResponse } from "next/server";

/** Batas isi laporan; laporan CSP normal di bawah 2 KB. */
const MAX_BYTES = 8 * 1024;

type CspReport = {
  "document-uri"?: unknown;
  "violated-directive"?: unknown;
  "effective-directive"?: unknown;
  "blocked-uri"?: unknown;
};

function teks(value: unknown): string {
  // Buang karakter kontrol agar isi laporan tidak bisa memalsukan baris log.
  return typeof value === "string" ? value.slice(0, 300).replace(/[\u0000-\u001f\u007f]/g, " ") : "";
}

/**
 * Menerima laporan pelanggaran CSP Report-Only dan mencatat satu baris ke log
 * runtime Vercel. Tidak menyimpan apa pun dan tidak membaca isi selain empat
 * kolom di bawah, jadi PII dari URL lengkap tidak ikut tercatat.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const body = await request.text().catch(() => "");
  if (!body || body.length > MAX_BYTES) {
    return new NextResponse(null, { status: 204 });
  }
  let report: CspReport | undefined;
  try {
    const parsed = JSON.parse(body) as { "csp-report"?: CspReport };
    report = parsed["csp-report"];
  } catch {
    return new NextResponse(null, { status: 204 });
  }
  if (report && typeof report === "object") {
    const halaman = teks(report["document-uri"]).split("?")[0];
    const diblokir = teks(report["blocked-uri"]).split("?")[0];
    const aturan = teks(report["effective-directive"]) || teks(report["violated-directive"]);
    console.warn(`[csp] ${aturan} memblokir ${diblokir || "(inline)"} di ${halaman}`);
  }
  return new NextResponse(null, { status: 204 });
}
