import type { FormFieldDef } from "@/lib/laporan/definitions";

/**
 * Validasi jawaban formulir laporan warga terhadap form_definitions di server
 * (B8). Skema API dulu `z.record(z.unknown())`, jadi klien bisa mengirim
 * nilai di luar opsi, larik berulang untuk select tunggal, atau teks tanpa
 * batas, dan menggelembungkan skor urgensi.
 *
 * Field wajib sengaja tidak ditolak di sini: laporan darurat yang belum
 * lengkap (mis. tanpa foto) lebih baik diterima daripada hilang.
 */

/** Field yang diisi lewat komponen pelapor/lokasi, bukan lewat `jawaban`. */
const DIISI_TERPISAH = new Set([
  "rekam_koordinat",
  "nama_pelapor",
  "nik",
  "telepon",
  "email",
  "kontak_darurat",
]);

const MAKS_TEKS = 5000;
const MAKS_PATH = 300;
const POLA_NAMA_BERKAS = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/;

/**
 * Path unggahan harus `<tipe>/<field>/<nama>` persis seperti yang dibuat rute unggah
 * (temuan review #189). Folder lain, termasuk karantina video yang belum diperiksa,
 * ditolak.
 */
function pathUnggahValid(path: string, tipe: TipeLaporan, fieldKey: string): boolean {
  if (path.length > MAKS_PATH) return false;
  const awalan = `${tipe}/${fieldKey}/`;
  if (!path.startsWith(awalan)) return false;
  const nama = path.slice(awalan.length);
  return POLA_NAMA_BERKAS.test(nama) && !nama.includes("..");
}

export type TipeLaporan = "kejadian" | "penanganan";

export type HasilValidasiJawaban =
  | { ok: true; jawaban: Record<string, unknown> }
  | { ok: false; field: string; pesan: string };

function gagal(field: FormFieldDef, alasan: string): HasilValidasiJawaban {
  return { ok: false, field: field.field_key, pesan: `${field.label}: ${alasan}` };
}

function angka(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

export function validasiJawaban(
  fields: readonly FormFieldDef[],
  jawaban: Record<string, unknown>,
  tipe: TipeLaporan,
): HasilValidasiJawaban {
  const bersih: Record<string, unknown> = {};
  for (const field of fields) {
    const key = field.field_key;
    if (DIISI_TERPISAH.has(key)) continue;
    const val = jawaban[key];
    if (val == null || val === "" || (Array.isArray(val) && val.length === 0)) continue;
    const validasi = field.validasi ?? {};
    const opsi = new Set((field.opsi ?? []).map((o) => o.value));

    switch (field.tipe_input) {
      case "select": {
        if (typeof val !== "string") return gagal(field, "pilih satu jawaban.");
        if (opsi.size > 0 && !opsi.has(val)) return gagal(field, "jawaban tidak dikenal.");
        bersih[key] = val;
        break;
      }
      case "multiselect": {
        if (!Array.isArray(val) || !val.every((v) => typeof v === "string")) {
          return gagal(field, "format pilihan tidak valid.");
        }
        const unik = Array.from(new Set(val as string[]));
        if (unik.length !== val.length) return gagal(field, "pilihan tidak boleh berulang.");
        if (opsi.size > 0 && unik.some((v) => !opsi.has(v))) return gagal(field, "ada pilihan yang tidak dikenal.");
        const maks = angka(validasi.max_select);
        if (maks != null && unik.length > maks) return gagal(field, `pilih paling banyak ${maks}.`);
        bersih[key] = unik;
        break;
      }
      case "rating":
      case "number": {
        const n = angka(val);
        if (n == null) return gagal(field, "harus berupa angka.");
        const min = angka(validasi.min) ?? 0;
        const max = angka(validasi.max);
        if (n < min || (max != null && n > max)) return gagal(field, "angka di luar rentang.");
        if (field.tipe_input === "rating" && !Number.isInteger(n)) return gagal(field, "harus bilangan bulat.");
        bersih[key] = n;
        break;
      }
      case "date": {
        if (typeof val !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(val) || Number.isNaN(Date.parse(val))) {
          return gagal(field, "tanggal tidak valid.");
        }
        bersih[key] = val;
        break;
      }
      case "time": {
        if (typeof val !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(val)) {
          return gagal(field, "jam tidak valid.");
        }
        bersih[key] = val;
        break;
      }
      case "file": {
        if (!Array.isArray(val) || !val.every((v) => typeof v === "string")) {
          return gagal(field, "berkas tidak valid.");
        }
        const paths = Array.from(new Set(val as string[]));
        const maks = angka(validasi.max_files) ?? 1;
        if (paths.length > maks) return gagal(field, `paling banyak ${maks} berkas.`);
        if (paths.some((p) => !pathUnggahValid(p, tipe, key))) {
          return gagal(field, "berkas tidak valid.");
        }
        bersih[key] = paths;
        break;
      }
      default: {
        // text, textarea, phone, email, dan tipe teks lain.
        if (typeof val !== "string") return gagal(field, "harus berupa teks.");
        const teks = val.trim();
        const maks = angka(validasi.max_length) ?? MAKS_TEKS;
        const min = angka(validasi.min_length);
        if (teks.length > maks) return gagal(field, `maksimal ${maks} karakter.`);
        if (min != null && teks.length > 0 && teks.length < min) return gagal(field, `minimal ${min} karakter.`);
        bersih[key] = teks;
      }
    }
  }
  return { ok: true, jawaban: bersih };
}
