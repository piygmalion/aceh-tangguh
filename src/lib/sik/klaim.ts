/** Klaim yang lebih tua dari ini dianggap milik proses yang mati dan boleh diambil alih. */
export const KLAIM_KEDALUWARSA_MS = 120_000;

/** Filter PostgREST `.or()` untuk baris yang belum diklaim atau klaimnya kedaluwarsa. */
export function filterKlaimBebas(nowMs: number = Date.now()): string {
  const batas = new Date(nowMs - KLAIM_KEDALUWARSA_MS).toISOString();
  return `decided_at.is.null,decided_at.lt.${batas}`;
}

export type KlaimResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: "sudah_diklaim" | "tulis_gagal" };

/**
 * Klaim baris lewat UPDATE bersyarat, tulis, lalu lepas klaim bila penulisan gagal.
 * Mencegah dua permintaan bersamaan sama-sama menulis (mis. terima calon dua kali).
 */
export async function klaimLaluTulis<T>(langkah: {
  klaim: () => Promise<boolean>;
  tulis: () => Promise<T | null>;
  lepas: () => Promise<void>;
}): Promise<KlaimResult<T>> {
  if (!(await langkah.klaim())) return { ok: false, reason: "sudah_diklaim" };
  let value: T | null = null;
  try {
    value = await langkah.tulis();
  } catch {
    value = null;
  }
  if (value === null) {
    await langkah.lepas();
    return { ok: false, reason: "tulis_gagal" };
  }
  return { ok: true, value };
}
