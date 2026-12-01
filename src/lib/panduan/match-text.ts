export function normalizeGuideQuery(raw: string): string {
  return raw
    .normalize("NFC")
    .toLowerCase()
    .replace(/[_./,;:!?()[\]"'`]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Akhiran yang boleh menempel tanpa mengubah kata dasar: "gempanya", "petakah". */
const AKHIRAN = "(?:nya|lah|kah|pun|ku|mu)?";

/**
 * Cocokkan pola sebagai kata utuh (A4). Dulu pola di atas 3 huruf dicocokkan
 * sebagai potongan teks, sehingga "kembali" berarti Bali, "petani" berarti peta,
 * dan "dibimbing" berarti DIBI.
 */
export function includesPattern(text: string, pattern: string): boolean {
  const p = normalizeGuideQuery(pattern);
  if (!p) return false;
  const akhiran = p.length <= 3 || /\d$/.test(p) ? "" : AKHIRAN;
  return new RegExp(`(?:^|\\s)${escapeRegExp(p)}${akhiran}(?=$|\\s)`).test(text);
}
