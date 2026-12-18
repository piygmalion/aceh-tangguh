/** Nomor penting publik: format tampilan dan tautan tel: tanpa membuang digit. */

export type NomorItem = {
  id: string;
  kategori: string;
  nama: string;
  telepon: string;
  kabupaten: string | null;
};

export type TeleponNormal = { tampil: string; tel: string | null };

function kelompok(digits: string, ukuran: number[]): string {
  const bagian: string[] = [];
  let i = 0;
  for (const n of ukuran) {
    if (i >= digits.length) break;
    bagian.push(digits.slice(i, i + n));
    i += n;
  }
  if (i < digits.length) bagian.push(digits.slice(i));
  return bagian.join("-");
}

function tampilNasional(nasional: string): string {
  if (nasional.length <= 5) return nasional;
  if (nasional.startsWith("08")) return kelompok(nasional, [4, 4, 4]);
  if (nasional.startsWith("0")) return kelompok(nasional, [4]);
  return nasional;
}

export function normalisasiTelepon(raw: string): TeleponNormal {
  const teks = raw.trim();
  const internasional = teks.startsWith("+");
  const digits = teks.replace(/\D/g, "");
  if (!digits) return { tampil: teks, tel: null };
  if (internasional) {
    const nasional = digits.startsWith("62") ? `0${digits.slice(2)}` : digits;
    return { tampil: tampilNasional(nasional), tel: `+${digits}` };
  }
  return { tampil: tampilNasional(digits), tel: digits };
}

/** Nomor tanpa kabupaten (nasional dan provinsi) selalu tampil lebih dulu. */
export function kelompokkanPerWilayah<T extends Pick<NomorItem, "kabupaten">>(
  items: T[],
  kabupaten: string | null,
): T[] {
  const umum = items.filter((i) => !i.kabupaten);
  const wilayah = items.filter((i) => i.kabupaten && (kabupaten === null || i.kabupaten === kabupaten));
  return [...umum, ...wilayah];
}

export function daftarKabupaten(items: Pick<NomorItem, "kabupaten">[]): string[] {
  return [...new Set(items.map((i) => i.kabupaten).filter((k): k is string => Boolean(k)))].sort((a, b) =>
    a.localeCompare(b, "id"),
  );
}
