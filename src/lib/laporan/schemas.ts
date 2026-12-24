import { z } from "zod";
import { LAPORAN_JENIS_SLUGS } from "@/lib/sik/juklak";

export const pelaporSchema = z.object({
  nama: z.string().min(2).max(120),
  nik: z.string().regex(/^\d{16}$/),
  telepon: z.string().min(8).max(20).optional(),
  email: z.string().email().optional(),
  kontak_darurat: z.string().optional(),
}).refine((d) => d.telepon || d.email, {
  message: "Telepon atau email wajib diisi",
});

export const lokasiSchema = z.object({
  latitude: z.number().min(1.5).max(6.5),
  longitude: z.number().min(95).max(98.5),
  kabupaten_kota: z.string().min(2),
  kecamatan: z.string().optional(),
  desa: z.string().optional(),
});

/** Tanggal kalender sungguhan (bukan 2026-02-31), tidak lebih dari sehari ke depan. */
export const tanggalSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) return false;
    return d.getTime() <= Date.now() + 36 * 60 * 60 * 1000 && d.getUTCFullYear() >= 2000;
  }, "Tanggal tidak valid");

export const kejadianSubmitSchema = z.object({
  jenis_bencana: z.enum(LAPORAN_JENIS_SLUGS),
  lokasi: lokasiSchema,
  pelapor: pelaporSchema,
  jawaban: z.record(z.string(), z.unknown()).default({}),
  addendum: z.string().max(500).optional(),
  consent: z.literal(true),
});

export const penangananSubmitSchema = z.object({
  jenis_bencana: z.enum(LAPORAN_JENIS_SLUGS),
  tipe_laporan: z.enum([
    "bantuan_diterima",
    "bantuan_belum_diterima",
    "aktivitas_penanganan",
    "umpan_balik",
  ]),
  tanggal_penanganan: tanggalSchema,
  jam_penanganan: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/).optional(),
  fase_penanganan: z.enum(["tanggap_darurat", "penanganan", "rehabilitasi"]).optional(),
  status_kebutuhan_sisa: z.enum(["terpenuhi", "parsial", "belum_terpenuhi"]).optional(),
  lokasi: lokasiSchema,
  pelapor: pelaporSchema,
  deskripsi_penanganan: z.string().min(50).max(5000),
  pelaku_penanganan: z.array(z.string()).default([]),
  jenis_bantuan: z.array(z.string()).default([]),
  jumlah_penerima_estimasi: z.number().int().positive().optional(),
  rating_kepuasan: z.number().int().min(1).max(5).optional(),
  jawaban: z.record(z.string(), z.unknown()).default({}),
  addendum: z.string().max(500).optional(),
  // Pelapor selalu mengirim NIK dan telepon/email, jadi persetujuan wajib (B9).
  consent: z.literal(true),
});

export type KejadianSubmit = z.infer<typeof kejadianSubmitSchema>;
export type PenangananSubmit = z.infer<typeof penangananSubmitSchema>;
