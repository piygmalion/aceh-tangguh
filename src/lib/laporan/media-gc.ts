import type { Json } from "@/lib/supabase/types";

const MEDIA_PATH_RE = /^(kejadian|penanganan)\/(foto|video)\/[A-Za-z0-9._-]+$/;

/** Collect storage object paths embedded in jawaban_json (foto/video uploads). */
export function collectReferencedMediaPaths(value: unknown, out = new Set<string>()): Set<string> {
  if (typeof value === "string") {
    if (MEDIA_PATH_RE.test(value)) out.add(value);
    return out;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectReferencedMediaPaths(item, out);
    return out;
  }
  if (value && typeof value === "object") {
    for (const item of Object.values(value as Record<string, unknown>)) {
      collectReferencedMediaPaths(item, out);
    }
  }
  return out;
}

export function collectReferencedMediaPathsFromRows(
  rows: Array<{ jawaban_json?: Json | null }>
): Set<string> {
  const out = new Set<string>();
  for (const row of rows) {
    collectReferencedMediaPaths(row.jawaban_json ?? null, out);
  }
  return out;
}

export const MEDIA_GC_REF_PAGE = 1000;

type JawabanPage = PromiseLike<{
  data: Array<{ id: string; jawaban_json?: Json | null }> | null;
  error: { message: string } | null;
}>;

/**
 * Baca semua baris jawaban_json per halaman dengan keyset (id > id terakhir), bukan offset.
 * Dengan offset, baris yang dihapus saat GC berjalan menggeser halaman sehingga satu baris
 * bisa terlewat dan medianya ikut terhapus. Melempar bila satu halaman gagal, supaya GC
 * berhenti alih-alih menghapus media yang rujukannya tidak sempat terbaca.
 * `page(afterId, limit)` harus mengurutkan menurut id naik dan memfilter id > afterId.
 */
export async function fetchAllJawaban(
  page: (afterId: string | null, limit: number) => JawabanPage,
  pageSize = MEDIA_GC_REF_PAGE,
): Promise<Array<{ jawaban_json?: Json | null }>> {
  const rows: Array<{ jawaban_json?: Json | null }> = [];
  let afterId: string | null = null;
  for (;;) {
    const { data, error } = await page(afterId, pageSize);
    if (error) throw new Error(error.message);
    const batch = data ?? [];
    // Berhenti hanya pada halaman kosong: max_rows server bisa lebih kecil dari pageSize.
    if (batch.length === 0) return rows;
    rows.push(...batch);
    afterId = batch[batch.length - 1].id;
  }
}

export type StorageListItem = {
  name: string;
  created_at?: string | null;
  id?: string | null;
};

export type OrphanCandidate = {
  path: string;
  createdAt: string;
};

/**
 * List objects under tipe/field prefixes that are older than maxAgeMs and
 * not referenced by any laporan jawaban_json.
 */
export function findOrphanMediaPaths(
  listed: Array<{ prefix: string; items: StorageListItem[] }>,
  referenced: Set<string>,
  nowMs: number,
  maxAgeMs: number
): OrphanCandidate[] {
  const orphans: OrphanCandidate[] = [];
  for (const { prefix, items } of listed) {
    for (const item of items) {
      if (!item.name || item.name.endsWith("/")) continue;
      const path = `${prefix}/${item.name}`;
      if (referenced.has(path)) continue;
      const createdAt = item.created_at;
      if (!createdAt) continue;
      const age = nowMs - Date.parse(createdAt);
      if (!Number.isFinite(age) || age < maxAgeMs) continue;
      orphans.push({ path, createdAt });
    }
  }
  return orphans;
}

export const MEDIA_GC_PREFIXES = [
  "kejadian/foto",
  "kejadian/video",
  "penanganan/foto",
  "penanganan/video",
  // Karantina unggah langsung: tidak pernah dirujuk laporan, jadi selalu dihapus setelah 48 jam.
  "kejadian/video-masuk",
  "penanganan/video-masuk",
] as const;

/** Default: keep unreferenced uploads for 48h (form abandon window). */
export const MEDIA_GC_MAX_AGE_MS = 48 * 60 * 60 * 1000;

export const MEDIA_GC_DELETE_BATCH = 50;
