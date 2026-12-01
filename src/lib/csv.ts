/**
 * Satu sel CSV yang aman dibuka di Excel/Sheets (C15): kutip, koma, dan baris
 * baru dibungkus tanda kutip, dan teks yang diawali = + - @ (atau tab/CR)
 * diberi awalan petik supaya tidak dijalankan sebagai rumus.
 */
export function selCsv(value: unknown): string {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function barisCsv(values: readonly unknown[]): string {
  return values.map(selCsv).join(",");
}
