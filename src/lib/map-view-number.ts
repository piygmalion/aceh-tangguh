/**
 * Angka tampilan peta dari URL. Nilai kosong, bukan angka, atau di luar rentang memakai
 * bawaan: ?lat=999 dulu membuat MapLibre melempar galat, dan ?lat= memindah peta ke khatulistiwa.
 */
export function parseViewNumber(
  raw: string | null,
  fallback: number,
  min: number,
  max: number,
): number {
  if (raw === null || raw.trim() === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
}
