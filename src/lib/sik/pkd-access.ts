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
