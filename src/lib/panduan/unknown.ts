import type { GuideLocale, GuideMatchReason } from "./types";

const REASONS = new Set<GuideMatchReason>(["emergency", "out_of_scope", "low_confidence"]);

/**
 * Nomor telepon dengan pemisah ("0812-3456-7890", "0812 3456 7890",
 * "+62 812.3456.7890") dulu lolos karena pola hanya mencari digit berurutan (B11).
 */
const POLA_TELEPON = /(?:\+\s?62|\b62|\b0)[\s.\-]?\d(?:[\s.\-]?\d){7,13}\b/g;
/** Deret angka panjang lain (NIK, rekening), juga bila dipisah spasi/titik/strip. */
const POLA_ANGKA_PANJANG = /\b\d(?:[\s.\-]?\d){9,}\b/g;

/**
 * Batas teks mentah yang diproses regex. Body publik bisa berukuran megabita;
 * dulu regex berjalan atas seluruh body lalu baru dipotong 160 karakter (P8-01).
 * 1000 karakter memberi ruang bagi redaksi yang memendekkan teks, sehingga
 * 160 karakter hasil tetap berasal dari teks yang sudah diredaksi utuh.
 */
const BATAS_PROSES_QUERY = 1000;

/** Redaksi kontak pribadi dari teks pengguna sebelum dicatat atau dipulihkan. */
export function sanitizeUnknownQuery(raw: string): string {
  let bounded = raw;
  if (raw.length > BATAS_PROSES_QUERY) {
    // Buang token terakhir yang terpotong, agar separuh nomor/email tidak lolos redaksi.
    bounded = raw.slice(0, BATAS_PROSES_QUERY).replace(/\S*$/, "");
  }
  return bounded
    .replace(/\S+@\S+/g, "[email]")
    .replace(POLA_TELEPON, "[tel]")
    .replace(POLA_ANGKA_PANJANG, "[angka]")
    .replace(/\b\d{8,}\b/g, "[angka]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
}

/**
 * Isi jawaban bot saat riwayat dipulihkan. Jawaban bot berisi nomor resmi
 * (Pusdalops, BPBD) dan tidak memuat teks pengguna, jadi tidak diredaksi (C10);
 * dulu nomor darurat resmi hilang menjadi "[tel]".
 */
export function sanitizeBotThreadBody(raw: string): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, 2000);
}

export function sanitizeUnknownPath(raw: string): string {
  const path = raw.split("?")[0]?.trim() || "/";
  if (!path.startsWith("/")) return "/";
  return path.slice(0, 80);
}

export function asUnknownReason(raw: string | undefined): GuideMatchReason {
  if (raw && REASONS.has(raw as GuideMatchReason)) return raw as GuideMatchReason;
  return "low_confidence";
}

export function asUnknownLocale(raw: string | undefined): GuideLocale {
  return raw === "en" ? "en" : "id";
}

export async function logUnknownIntent(input: {
  query: string;
  locale: GuideLocale;
  reason?: GuideMatchReason;
  pathname?: string;
}): Promise<void> {
  try {
    await fetch("/api/panduan/unknown", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: input.query,
        locale: input.locale,
        reason: input.reason,
        pathname: input.pathname,
      }),
    });
  } catch {
    // Fail closed on static preview and network errors.
  }
}
