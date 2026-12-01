import { readFile } from "fs/promises";
import path from "path";
import type {
  AnalisisAnggaran,
  AnggaranApiResponse,
  KegiatanAnggaran,
  KegiatanFixture,
} from "./anggaran-types";
import {
  asRecord,
  fetchAllRows,
  trySupabaseThenFixture,
  type FallbackReason,
} from "./supabase/fallback";
import type { TypedSupabaseClient } from "./supabase/server";
import type { AnggaranAnalisisRow, AnggaranKegiatanRow } from "./supabase/types";

export {
  formatRpCompact,
  formatRpFull,
  pctOf,
} from "./anggaran-format";

let cache: AnggaranApiResponse | null = null;

function asAnalisis(payload: unknown): AnalisisAnggaran | null {
  const rec = asRecord(payload);
  if (!rec.metadata && rec.total_anggaran_rp == null && !rec.per_fase) {
    return null;
  }
  return rec as unknown as AnalisisAnggaran;
}

export function kegiatanFromRow(row: AnggaranKegiatanRow): KegiatanAnggaran {
  // Kolom tabel bisa disunting lewat Database explorer, sedangkan payload JSON
  // menyimpan salinan impor awal. Kolom yang terisi harus menang, kalau tidak
  // suntingan tidak pernah tampil (P3-04).
  const payload = asRecord(row.payload) as Partial<KegiatanAnggaran>;
  const skpdKolom = row.skpd?.trim();
  const skpdPayload = Array.isArray(payload.skpd) ? payload.skpd : [];
  const skpd = skpdKolom
    ? skpdPayload.includes(skpdKolom)
      ? skpdPayload
      : [skpdKolom, ...skpdPayload.slice(1)]
    : skpdPayload;
  const teks = (kolom: string | null | undefined, cadangan: string | undefined) =>
    kolom?.trim() || cadangan || "";
  return {
    ...(payload as KegiatanAnggaran),
    id: payload.id || row.id,
    nama_kegiatan: teks(row.nama, payload.nama_kegiatan),
    fase_penanganan: teks(row.fase, payload.fase_penanganan),
    kategori_kegiatan: teks(row.kategori, payload.kategori_kegiatan),
    program: payload.program || "",
    kegiatan_apba: payload.kegiatan_apba || "",
    penanggung_jawab: payload.penanggung_jawab ?? [],
    skpd,
    kode_rekening: payload.kode_rekening ?? [],
    uraian_anggaran: payload.uraian_anggaran ?? [],
    // Data impor menyimpan total_rp 0 sebagai placeholder, jadi 0 tidak menimpa payload.
    jumlah_anggaran_rp:
      row.total_rp != null && Number(row.total_rp) > 0
        ? Number(row.total_rp)
        : (payload.jumlah_anggaran_rp ?? row.total_rp ?? 0),
    jumlah_item_anggaran: payload.jumlah_item_anggaran ?? 0,
    tahun_anggaran: row.tahun ?? payload.tahun_anggaran,
  };
}

async function loadAnggaranFromSupabase(
  client: TypedSupabaseClient
): Promise<AnggaranApiResponse | null> {
  const { data: analisisRow, error: analisisError } = await client
    .from("anggaran_analisis")
    .select("*")
    .eq("tahun", 2026)
    .maybeSingle();

  if (analisisError) throw new Error(analisisError.message);
  const analisis = analisisRow
    ? asAnalisis((analisisRow as AnggaranAnalisisRow).payload)
    : null;
  if (!analisis) return null;

  const rows = await fetchAllRows<AnggaranKegiatanRow>((from, to) =>
    client
      .from("anggaran_kegiatan")
      .select("*")
      .eq("tahun", 2026)
      .range(from, to)
  );
  if (rows.length === 0) return null;

  return {
    analisis,
    kegiatan: rows.map(kegiatanFromRow),
    source: "supabase",
  };
}

export async function loadAnggaranFixtures(): Promise<AnggaranApiResponse> {
  if (cache) return cache;

  const base = path.join(process.cwd(), "data/staff");
  const [analisisRaw, kegiatanRaw] = await Promise.all([
    readFile(path.join(base, "analisis-anggaran-2026.json"), "utf8"),
    readFile(path.join(base, "kegiatan-penanganan-2026.json"), "utf8"),
  ]);

  const analisis = JSON.parse(analisisRaw) as AnalisisAnggaran;
  const kegiatanFile = JSON.parse(kegiatanRaw) as KegiatanFixture;

  cache = {
    analisis,
    kegiatan: kegiatanFile.kegiatan ?? [],
    source: "fixture",
  };
  return cache;
}

/**
 * Staff-only budget loader. `client` must be the session-bound client from
 * `requireStaffApi()` / `requireStaffPage()` so reads run as the signed-in
 * staff user under RLS. It never creates an anon or service-role client; with
 * `null` (or on error / empty rows) it serves the `data/staff` fixture and
 * reports why via `fallbackReason` and a `console.warn`.
 */
export async function loadAnggaran(
  client: TypedSupabaseClient | null,
  options?: {
    onFallback?: (info: { label: string; reason: FallbackReason; error?: unknown }) => void;
  }
): Promise<AnggaranApiResponse> {
  const loaded = await trySupabaseThenFixture(
    loadAnggaranFromSupabase,
    loadAnggaranFixtures,
    {
      label: "anggaran",
      client,
      onFallback: options?.onFallback,
      isEmpty: (value) =>
        !value.analisis || !Array.isArray(value.kegiatan) || value.kegiatan.length === 0,
    }
  );
  return {
    ...loaded.data,
    source: loaded.source,
    ...(loaded.fallbackReason ? { fallbackReason: loaded.fallbackReason } : {}),
  };
}
