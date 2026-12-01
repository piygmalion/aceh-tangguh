import { ALLOWED_LAPORAN_TIPE } from "@/lib/security/magic-bytes";

/**
 * Unggah video langsung ke Supabase Storage lewat URL bertanda tangan (C4).
 * Fungsi Vercel menolak badan permintaan di atas ~4,5 MB, jadi video 4,5 sampai
 * 10 MB dulu selalu gagal walau batas aplikasi 10 MB. Server tetap memilih
 * path, dan berkas diperiksa magic bytes-nya setelah terunggah.
 */

export const MAKS_BYTE_VIDEO = 10 * 1024 * 1024;
/** Di atas ambang ini klien memakai unggah langsung, di bawahnya rute biasa. */
export const AMBANG_UNGGAH_LANGSUNG = 4 * 1024 * 1024;

const MIME_VIDEO: Record<string, string> = {
  "video/mp4": "mp4",
  "video/quicktime": "mov",
};

/**
 * Video unggah langsung masuk ke folder karantina dulu. Hanya `/upload/periksa` yang
 * memindahkannya ke `<tipe>/video/` setelah magic bytes-nya cocok, dan laporan hanya
 * menerima path di `<tipe>/video/`. Berkas yang tidak pernah diperiksa tetap di
 * karantina, tidak bisa dilampirkan, dan dihapus GC media (temuan review #189).
 */
export const FOLDER_KARANTINA_VIDEO = "video-masuk";

const POLA_PATH_KARANTINA =
  /^(kejadian|penanganan)\/video-masuk\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:mp4|mov))$/;

export type PermintaanUnggahLangsung =
  | { ok: true; laporanTipe: string; ext: string; mime: string }
  | { ok: false; pesan: string };

export function periksaPermintaanUnggahLangsung(body: unknown): PermintaanUnggahLangsung {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const laporanTipe = typeof b.laporan_tipe === "string" ? b.laporan_tipe.trim() : "";
  const fieldKey = typeof b.field_key === "string" ? b.field_key.trim() : "";
  const mime = typeof b.mime === "string" ? b.mime.trim().toLowerCase() : "";
  const size = typeof b.size === "number" && Number.isFinite(b.size) ? b.size : -1;

  if (!ALLOWED_LAPORAN_TIPE.has(laporanTipe) || fieldKey !== "video") {
    return { ok: false, pesan: "Field unggahan tidak dikenal." };
  }
  const ext = MIME_VIDEO[mime];
  if (!ext) return { ok: false, pesan: "Video harus berupa berkas MP4 atau MOV." };
  if (size <= 0) return { ok: false, pesan: "Ukuran berkas tidak valid." };
  if (size > MAKS_BYTE_VIDEO) return { ok: false, pesan: "Berkas lebih dari 10 MB." };
  return { ok: true, laporanTipe, ext, mime };
}

export function pathKarantinaVideo(laporanTipe: string, namaBerkas: string): string {
  return `${laporanTipe}/${FOLDER_KARANTINA_VIDEO}/${namaBerkas}`;
}

/** Path karantina yang dibuat server untuk unggah langsung. */
export function pathVideoLangsungValid(path: unknown): path is string {
  return typeof path === "string" && POLA_PATH_KARANTINA.test(path);
}

/** Path akhir video setelah lolos pemeriksaan: `<tipe>/video/<nama>`. */
export function pathVideoTerverifikasi(pathKarantina: string): string {
  const m = POLA_PATH_KARANTINA.exec(pathKarantina);
  if (!m) throw new Error("path karantina tidak valid");
  return `${m[1]}/video/${m[2]}`;
}
