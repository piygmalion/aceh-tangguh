import { ACEH_KABUPATEN } from "@/lib/sik/juklak";

/**
 * Pencocokan kabupaten untuk admin_kabkota. Cermin dari SQL `sik_kab_kode` dan
 * `sik_kab_ok` (migrasi 20261201120000_rls_fase0_celah_akses), supaya gerbang
 * aplikasi dan RLS memberi jawaban yang sama.
 */

const PREFIX_NAMA = /^(kabupaten|kab\.?|kota)\s+/;

/** Kode katalog 4 digit untuk kode ("1106", "11.06") atau nama ("Kab. Aceh Besar"). */
export function kodeKabKatalog(value: string | null | undefined): string | null {
  const raw = (value ?? "").trim();
  if (!raw) return null;
  const kode = raw.replace(/\./g, "");
  const nama = raw.toLowerCase().replace(PREFIX_NAMA, "");
  const hit = ACEH_KABUPATEN.find((k) => k.kode === kode || k.nama.toLowerCase() === nama);
  return hit?.kode ?? null;
}

/** Kab katalog untuk scope profil, atau null bila scope di luar katalog. */
export function kabKatalog(scope: string | null | undefined): { kode: string; nama: string } | null {
  const kode = kodeKabKatalog(scope);
  if (!kode) return null;
  const hit = ACEH_KABUPATEN.find((k) => k.kode === kode);
  return hit ? { kode: hit.kode, nama: hit.nama } : null;
}

/**
 * Baris lolos bila setiap kode/nama kab yang terisi menunjuk ke kab scope, dan
 * minimal satu terisi. Scope di luar katalog jatuh ke perbandingan persis.
 */
export function kabScopeEqualsRow(
  scope: string,
  row: { kode_kabupaten?: string | null; kabupaten?: string | null },
): boolean {
  const kode = row.kode_kabupaten?.trim() || "";
  const nama = row.kabupaten?.trim() || "";
  const scopeKode = kodeKabKatalog(scope);
  if (!scopeKode) return kode === scope.trim() || nama === scope.trim();
  const terisi = [kode, nama].filter(Boolean);
  if (terisi.length === 0) return false;
  return terisi.every((v) => kodeKabKatalog(v) === scopeKode);
}

function kutip(value: string): string {
  return `"${value.replace(/["\\]/g, "")}"`;
}

/** Varian penulisan nama kab yang dikenali `kodeKabKatalog`, untuk filter daftar. */
function variasiNama(nama: string): string[] {
  return [nama, `Kabupaten ${nama}`, `Kab. ${nama}`, `Kab ${nama}`, `Kota ${nama}`];
}

/**
 * Filter PostgREST `.or()` untuk daftar baris milik satu kab: kode (dengan atau
 * tanpa titik) di kolom kode, dan nama katalog tanpa peduli huruf di kolom nama.
 */
export function kabListOrFilter(
  kab: { kode: string; nama: string },
  kolom: { kode?: string; nama: string },
): string {
  const parts: string[] = [];
  const kodeBertitik = `${kab.kode.slice(0, 2)}.${kab.kode.slice(2)}`;
  if (kolom.kode) {
    parts.push(`${kolom.kode}.eq.${kab.kode}`, `${kolom.kode}.eq.${kutip(kodeBertitik)}`);
  } else {
    parts.push(`${kolom.nama}.eq.${kab.kode}`, `${kolom.nama}.eq.${kutip(kodeBertitik)}`);
  }
  for (const v of variasiNama(kab.nama)) parts.push(`${kolom.nama}.ilike.${kutip(v)}`);
  return parts.join(",");
}

/**
 * Filter `.or()` untuk daftar milik admin_kabkota dengan kolom kode_kabupaten
 * dan kabupaten. Scope di luar katalog hanya cocok persis; scope kosong tidak
 * cocok dengan baris mana pun.
 */
export function kabScopeOrFilter(scope: string | null | undefined): string {
  const kab = kabKatalog(scope);
  if (kab) return kabListOrFilter(kab, { kode: "kode_kabupaten", nama: "kabupaten" });
  const raw = (scope ?? "").trim();
  if (!raw) return "id.is.null";
  return `kode_kabupaten.eq.${kutip(raw)},kabupaten.eq.${kutip(raw)}`;
}
