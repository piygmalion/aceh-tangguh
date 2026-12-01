/**
 * Satu tempat untuk waktu WIB (Fase 3.2). Server Vercel berjalan di UTC, jadi
 * `new Date("2026-12-01T13:00")` tanpa offset dibaca sebagai 13.00 UTC (20.00 WIB),
 * dan `toISOString().slice(0, 10)` memberi tanggal UTC, bukan tanggal WIB.
 */

export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const POLA_OFFSET = /(?:[zZ]|[+-]\d{2}:?\d{2})$/;

/** Waktu lokal sumber Indonesia ("2026-12-01 13:00:00") sebagai WIB. Teks yang sudah punya offset dipakai apa adanya. */
export function parseWaktuWib(teks: string | null | undefined): number | null {
  if (!teks) return null;
  const iso = teks.trim().replace(" ", "T");
  if (!iso) return null;
  const ms = Date.parse(POLA_OFFSET.test(iso) ? iso : `${iso}+07:00`);
  return Number.isNaN(ms) ? null : ms;
}

/** Waktu UTC tanpa offset ("2026-12-01 06:00:00") sebagai UTC. Teks yang sudah punya offset dipakai apa adanya. */
export function parseWaktuUtc(teks: string | null | undefined): number | null {
  if (!teks) return null;
  const iso = teks.trim().replace(" ", "T");
  if (!iso) return null;
  const ms = Date.parse(POLA_OFFSET.test(iso) ? iso : `${iso}Z`);
  return Number.isNaN(ms) ? null : ms;
}

/** Tanggal kalender WIB (YYYY-MM-DD) untuk sebuah instan. */
export function tanggalWib(waktu: Date | number | string = new Date()): string {
  const ms = waktu instanceof Date ? waktu.getTime() : typeof waktu === "number" ? waktu : Date.parse(waktu);
  return new Date(ms + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

/** Tahun kalender WIB untuk sebuah instan. */
export function tahunWib(waktu: Date | number | string = new Date()): number {
  return Number(tanggalWib(waktu).slice(0, 4));
}
