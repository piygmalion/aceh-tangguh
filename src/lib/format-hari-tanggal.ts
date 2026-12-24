/**
 * Format tampilan untuk `KejadianRow.hari_tanggal`.
 *
 * Sumber menulis kolom ini sebagai "Hari, YYYY-MM-DD" (mis. "Senin, 2026-12-14"),
 * tetapi sebagian baris berisi rentang atau bulan saja ("November-Desember 2025",
 * "Juni 2024"). Hanya pola pertama yang diformat ulang. Selain itu dikembalikan
 * apa adanya supaya tidak ada tanggal yang dikarang.
 */

export type LocaleHariTanggal = "id" | "en";

const HARI_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"] as const;
const HARI_EN = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const BULAN_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;
const BULAN_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const POLA = /^([A-Za-z]+),\s*(\d{4})-(\d{2})-(\d{2})$/;

export function formatHariTanggal(raw: string, locale: LocaleHariTanggal): string {
  if (typeof raw !== "string") return "";
  const cocok = POLA.exec(raw.trim());
  if (!cocok) return raw;

  const indeksHari = HARI_ID.findIndex((h) => h.toLowerCase() === cocok[1].toLowerCase());
  if (indeksHari === -1) return raw;

  const tahun = Number(cocok[2]);
  const bulan = Number(cocok[3]);
  const hari = Number(cocok[4]);
  // Tanggal kalender, bukan saat: UTC dipakai agar zona waktu peramban tidak menggeser hari.
  const tgl = new Date(Date.UTC(tahun, bulan - 1, hari));
  if (
    tgl.getUTCFullYear() !== tahun ||
    tgl.getUTCMonth() !== bulan - 1 ||
    tgl.getUTCDate() !== hari
  ) {
    return raw;
  }
  // Nama hari dan tanggal sama-sama data sumber. Bila tidak cocok, jangan menebak mana yang benar.
  if (tgl.getUTCDay() !== indeksHari) return raw;

  const en = locale === "en";
  const namaHari = (en ? HARI_EN : HARI_ID)[indeksHari];
  const namaBulan = (en ? BULAN_EN : BULAN_ID)[bulan - 1];
  return `${namaHari}, ${hari} ${namaBulan} ${tahun}`;
}
