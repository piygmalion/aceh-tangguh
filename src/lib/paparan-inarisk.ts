import { normalizeKabupatenKey } from "./kabupaten-join";

/**
 * DATA-30: InaRISK model exposure (paparan) per kab/kota × ancaman.
 * Fixture: public/fixtures/paparan-inarisk.json (scripts/build-paparan-inarisk.py).
 *
 * These are potential exposure figures from the InaRISK risk model,
 * not casualties or incident impact. Never label them "korban" or "dampak".
 */
export type PaparanAngka = {
  jiwa_terpapar: number;
  luas_risiko_ha: number;
  kerugian_fisik_juta_rp: number;
  kerugian_ekonomi_juta_rp: number;
  kerusakan_lingkungan_ha: number;
};

export type PaparanKab = {
  kabupaten_kota: string;
  kode_inarisk: string;
  paparan: Partial<Record<string, PaparanAngka>>;
};

export type PaparanPayload = {
  metadata: {
    judul?: string;
    sumber?: string;
    snapshot?: string;
    satuan_kerugian?: string;
    catatan?: string;
  };
  kabupaten_kota: PaparanKab[];
  source?: string;
};

export const PAPARAN_FIXTURE_PATH = "public/fixtures/paparan-inarisk.json";

/** One kab × ancaman lookup; undefined when InaRISK has no row (absence is data). */
export function paparanFor(
  payload: PaparanPayload | null | undefined,
  kab: string | null | undefined,
  ancaman: string | null | undefined,
): PaparanAngka | undefined {
  if (!payload || !kab || !ancaman) return undefined;
  const key = normalizeKabupatenKey(kab);
  if (!key) return undefined;
  const row = payload.kabupaten_kota.find(
    (r) => normalizeKabupatenKey(r.kabupaten_kota) === key,
  );
  return row?.paparan[ancaman];
}

/** Juta rupiah → readable "Rp 2,46 triliun" / "Rp 984 miliar" (id) or "IDR 2.46 trillion" (en). */
export function formatJutaRupiah(juta: number, locale: "id" | "en" = "id"): string {
  const loc = locale === "en" ? "en-US" : "id-ID";
  const fmt = (n: number) => n.toLocaleString(loc, { maximumFractionDigits: 2 });
  const prefix = locale === "en" ? "IDR " : "Rp ";
  if (juta >= 1_000_000) {
    return `${prefix}${fmt(juta / 1_000_000)} ${locale === "en" ? "trillion" : "triliun"}`;
  }
  if (juta >= 1_000) {
    return `${prefix}${fmt(juta / 1_000)} ${locale === "en" ? "billion" : "miliar"}`;
  }
  return `${prefix}${fmt(juta)} ${locale === "en" ? "million" : "juta"}`;
}
