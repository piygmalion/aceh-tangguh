import type { AdminProfile } from "@/lib/auth/types";
import { kabKatalog, kabListOrFilter, kodeKabKatalog } from "@/lib/sik/kab-scope";
import { isKabScoped, isProvinsiOps, scopeKabupaten, type ScopeDecision } from "@/lib/sik/roles";

export type LaporanKabFilter = { kode: string; nama: string };

export type LaporanListDecision =
  | { ok: true; filter: LaporanKabFilter | null }
  | { ok: false; status: 403; error: "forbidden" };

function catalogFromScope(profile: AdminProfile | null): LaporanKabFilter | null {
  if (!isKabScoped(profile)) return null;
  return kabKatalog(scopeKabupaten(profile));
}

/**
 * List/summary GET laporan_*. Operator provinsi melihat semua, admin kab hanya
 * kabnya (tanpa profil katalog → 403). Peran lain tidak punya wilayah laporan,
 * jadi ditolak walau matriks peran memberi modul moderasi (P3-05).
 */
export function authorizeLaporanList(profile: AdminProfile | null): LaporanListDecision {
  if (isProvinsiOps(profile)) return { ok: true, filter: null };
  if (!isKabScoped(profile)) return { ok: false, status: 403, error: "forbidden" };
  const filter = catalogFromScope(profile);
  if (!filter) return { ok: false, status: 403, error: "forbidden" };
  return { ok: true, filter };
}

/** Baris laporan lolos jika kabupaten_kota mengenai kode/nama katalog yang sama dengan scope. */
export function matchesLaporanKabScope(
  profile: AdminProfile | null,
  kabupatenKota: string | null | undefined,
): boolean {
  if (isProvinsiOps(profile)) return true;
  if (!isKabScoped(profile)) return false;
  const filter = catalogFromScope(profile);
  if (!filter) return false;
  return kodeKabKatalog(kabupatenKota) === filter.kode;
}

/**
 * Verifikasi laporan atau tautkan ke kejadian. Scope kab dicek lebih dulu (403),
 * lalu laporan yang sudah tertaut ditolak (409).
 */
export function authorizeLaporanModerasi(
  profile: AdminProfile | null,
  laporan: { kabupaten_kota: string | null | undefined; kejadian_id?: string | null },
): ScopeDecision {
  if (!matchesLaporanKabScope(profile, laporan.kabupaten_kota)) {
    return { ok: false, status: 403, error: "forbidden" };
  }
  if (laporan.kejadian_id) return { ok: false, status: 409, error: "laporan sudah tertaut" };
  return { ok: true };
}

/** Tabel reports warisan tidak punya kolom kab — kab ditolak. */
export function authorizeLegacyReports(
  profile: AdminProfile | null,
): { ok: true } | { ok: false; status: 403; error: "forbidden" } {
  if (isKabScoped(profile)) return { ok: false, status: 403, error: "forbidden" };
  return { ok: true };
}

export function laporanKabOrFilter(filter: LaporanKabFilter): string {
  return kabListOrFilter(filter, { nama: "kabupaten_kota" });
}
