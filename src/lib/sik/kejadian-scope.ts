import type { AdminProfile } from "@/lib/auth/types";
import { findKabupaten } from "@/lib/sik/juklak";
import { isKabScoped, scopeKabupaten } from "@/lib/sik/roles";

export type KabRef = { kode_kabupaten?: string | null; kabupaten?: string | null };

export type KejadianKabDecision =
  | { ok: true; kab: { kode: string; nama: string } | null }
  | { ok: false; status: 403; error: "forbidden" };

const FORBIDDEN = { ok: false, status: 403, error: "forbidden" } as const;

/**
 * Kab yang boleh ditulis ke header kejadian_operasi (POST/PATCH).
 * admin_kabkota hanya boleh kab katalog miliknya; input kosong diisi kab itu.
 * Peran lain boleh kab mana pun; kab di luar katalog tetap diteruskan apa adanya (kab: null).
 */
export function resolveKejadianKabWrite(
  profile: AdminProfile | null,
  input: KabRef,
): KejadianKabDecision {
  const raw = input.kode_kabupaten?.trim() || input.kabupaten?.trim() || "";
  const requested = raw ? findKabupaten(raw) : undefined;

  if (!isKabScoped(profile)) {
    return { ok: true, kab: requested ? { kode: requested.kode, nama: requested.nama } : null };
  }

  const own = findKabupaten(scopeKabupaten(profile));
  if (!own) return FORBIDDEN;
  if (raw && (!requested || requested.kode !== own.kode)) return FORBIDDEN;
  return { ok: true, kab: { kode: own.kode, nama: own.nama } };
}

type KibFields = {
  kode_kabupaten?: string | null;
  kode_jenis?: number | string | null;
  tarikh?: string | null;
};

/** True bila kab, jenis, atau tarikh yang menyusun KIB berubah. Field yang tidak dikirim dianggap tetap. */
export function kibPerluAlokasiUlang(current: KibFields, next: KibFields): boolean {
  const keys = ["kode_kabupaten", "kode_jenis", "tarikh"] as const;
  return keys.some((key) => {
    if (next[key] === undefined) return false;
    return String(next[key] ?? "") !== String(current[key] ?? "");
  });
}
