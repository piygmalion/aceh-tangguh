import type { ZodError } from "zod";

/** Label field yang dikenali warga, untuk pesan validasi dari server. */
const LABEL_FIELD: Record<string, string> = {
  "pelapor.nama": "nama (minimal 2 huruf)",
  "pelapor.nik": "NIK (16 digit)",
  "pelapor.telepon": "nomor telepon (8 sampai 20 digit)",
  "pelapor.email": "email",
  pelapor: "telepon atau email",
  "lokasi.kabupaten_kota": "kabupaten/kota",
  "lokasi.latitude": "titik lokasi (harus di Aceh)",
  "lokasi.longitude": "titik lokasi (harus di Aceh)",
  jenis_bencana: "jenis bencana",
  tipe_laporan: "tipe laporan",
  tanggal_penanganan: "tanggal penanganan",
  deskripsi_penanganan: "deskripsi penanganan (minimal 50 karakter)",
  jumlah_penerima_estimasi: "perkiraan jumlah penerima",
  rating_kepuasan: "penilaian kepuasan",
  addendum: "catatan tambahan (maksimal 500 karakter)",
  consent: "persetujuan penggunaan data",
};

/**
 * Satu kalimat yang bisa dibaca warga dari galat zod, menggantikan
 * `error.flatten()` yang dulu tampil sebagai "[object Object]" (B-P6-02).
 */
export function pesanValidasi(error: ZodError): string {
  const labels: string[] = [];
  for (const issue of error.issues) {
    const path = issue.path.join(".");
    const label =
      LABEL_FIELD[path] ??
      (path.startsWith("jawaban") ? "jawaban formulir" : path ? path.replace(/_/g, " ") : issue.message);
    if (!labels.includes(label)) labels.push(label);
  }
  return labels.length > 0
    ? `Periksa isian berikut: ${labels.join(", ")}.`
    : "Isian laporan tidak valid.";
}

/**
 * Ambil pesan teks dari badan galat API. Menerima string, `{ message }`, dan
 * bentuk lama `{ formErrors, fieldErrors }` dari zod.
 */
export function pesanGalatApi(body: unknown, fallback: string): string {
  const err = body && typeof body === "object" && "error" in body ? (body as { error: unknown }).error : body;
  if (typeof err === "string" && err.trim()) return err;
  if (err && typeof err === "object") {
    const rec = err as Record<string, unknown>;
    if (typeof rec.message === "string" && rec.message.trim()) return rec.message;
    const formErrors = Array.isArray(rec.formErrors) ? rec.formErrors.filter((m) => typeof m === "string") : [];
    const fieldErrors =
      rec.fieldErrors && typeof rec.fieldErrors === "object"
        ? Object.keys(rec.fieldErrors as Record<string, unknown>)
        : [];
    if (formErrors.length > 0 || fieldErrors.length > 0) {
      const parts = [...formErrors, ...fieldErrors.map((f) => LABEL_FIELD[f] ?? f.replace(/_/g, " "))];
      return `Periksa isian berikut: ${parts.join(", ")}.`;
    }
  }
  return fallback;
}
