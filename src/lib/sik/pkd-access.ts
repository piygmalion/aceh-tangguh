import type { AdminProfile } from "@/lib/auth/types";
import {
  isDesaRole,
  isKabScoped,
  isPenilaiPkd,
  isProvinsiOps,
  matchesKabScope,
  scopeDesa,
  type ScopeDecision,
} from "@/lib/sik/roles";

export type PkdAksi = "jawab" | "submit" | "kunci" | "buka" | "evaluasi" | "final";

export type PkdTugasRef = {
  kode_desa_kelurahan: string;
  kode_kabupaten?: string | null;
  kabupaten?: string | null;
  status: string;
};

/** Status asal yang sah per aksi (status tabel pkd_tugas: draft, submitted, locked, in_review, returned, final). */
export const PKD_STATUS_ASAL: Record<PkdAksi, readonly string[]> = {
  jawab: ["draft", "returned"],
  submit: ["draft", "returned"],
  kunci: ["submitted", "in_review"],
  buka: ["submitted", "in_review", "locked", "final"],
  evaluasi: ["locked", "in_review"],
  final: ["locked", "in_review"],
};

const FORBIDDEN = { ok: false, status: 403, error: "forbidden" } as const;
const STATUS_SALAH = { ok: false, status: 409, error: "status tugas tidak mengizinkan aksi ini" } as const;

function pemilikTugas(profile: AdminProfile | null, tugas: PkdTugasRef): boolean {
  if (isProvinsiOps(profile)) return true;
  if (isDesaRole(profile)) return scopeDesa(profile) === tugas.kode_desa_kelurahan.trim();
  if (isKabScoped(profile)) return matchesKabScope(profile, tugas);
  return false;
}

function penilaiAtauProvinsi(profile: AdminProfile | null): boolean {
  return isPenilaiPkd(profile) || isProvinsiOps(profile);
}

/**
 * Pelaku salah → 403; status asal salah → 409.
 * Keputusan pemilik 30 Nov 2026: tugas `final` hanya boleh dibuka kembali oleh provinsi/super.
 */
export function authorizePkdAksi(
  profile: AdminProfile | null,
  aksi: PkdAksi,
  tugas: PkdTugasRef,
): ScopeDecision {
  const bolehPelaku =
    aksi === "jawab" || aksi === "submit"
      ? pemilikTugas(profile, tugas)
      : aksi === "buka" && tugas.status === "final"
        ? isProvinsiOps(profile)
        : penilaiAtauProvinsi(profile);
  if (!bolehPelaku) return FORBIDDEN;
  if (!PKD_STATUS_ASAL[aksi].includes(tugas.status)) return STATUS_SALAH;
  return { ok: true };
}

export type PkdDesaRef = {
  nama?: string | null;
  kabupaten?: string | null;
  kode_kabupaten?: string | null;
};

export type PkdEnsureDecision =
  | { ok: true; kode: string }
  | { ok: false; status: 400 | 403 | 404; error: string };

/**
 * Siapa boleh membuat tugas PKD untuk desa mana (uji manual 1 Des 2026).
 * Desa memakai kodenya sendiri. Peran lain wajib menyebut kode desa 10 digit yang ada di
 * `profil_desa`; kab hanya untuk desa di kabnya. Kab tugas diambil dari baris desa,
 * tidak pernah dari profil pembuat.
 */
export function authorizePkdEnsureTugas(
  profile: AdminProfile | null,
  kodeDiminta: string | null | undefined,
  desa: PkdDesaRef | null,
): PkdEnsureDecision {
  if (isDesaRole(profile)) {
    const kode = scopeDesa(profile);
    return kode ? { ok: true, kode } : FORBIDDEN;
  }
  if (!isProvinsiOps(profile) && !isPenilaiPkd(profile) && !isKabScoped(profile)) return FORBIDDEN;
  const kode = (kodeDiminta ?? "").trim();
  if (!/^\d{10}$/.test(kode)) return { ok: false, status: 400, error: "kode desa harus 10 digit" };
  if (!desa) return { ok: false, status: 404, error: "kode desa tidak dikenal" };
  if (isKabScoped(profile) && !matchesKabScope(profile, desa)) return FORBIDDEN;
  return { ok: true, kode };
}
