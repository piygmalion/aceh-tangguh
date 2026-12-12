import { inAcehBounds } from "@/lib/laporan/definitions";

export type ApplyLokasiOk = {
  ok: true;
  latitude: number;
  longitude: number;
};

export type ApplyLokasiErr = {
  ok: false;
  reason: "invalid" | "outside_aceh";
};

export type ApplyLokasiResult = ApplyLokasiOk | ApplyLokasiErr;

function roundCoord(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}

export function applyLokasiCoords(lat: unknown, lon: unknown): ApplyLokasiResult {
  const latitude = typeof lat === "number" ? lat : Number(lat);
  const longitude = typeof lon === "number" ? lon : Number(lon);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return { ok: false, reason: "invalid" };
  }
  if (!inAcehBounds(latitude, longitude)) {
    return { ok: false, reason: "outside_aceh" };
  }
  return {
    ok: true,
    latitude: roundCoord(latitude),
    longitude: roundCoord(longitude),
  };
}

/** Lokasi di formulir lapor sebelum dikirim. Koordinat null berarti pelapor belum memilih titik. */
export type LokasiDraft = {
  latitude: number | null;
  longitude: number | null;
  kabupaten_kota: string;
};

export type MasalahLokasi = "belum_dipilih" | "luar_aceh" | "kabupaten_kosong";

/**
 * Formulir lapor tidak lagi memulai dengan titik Banda Aceh. Laporan hanya boleh
 * lanjut setelah pelapor sendiri menandai lokasi (ketuk peta, geser pin, GPS, atau
 * ketik koordinat) dan memilih kabupaten/kota.
 */
export function periksaLokasi(lokasi: LokasiDraft): MasalahLokasi | null {
  if (lokasi.latitude == null || lokasi.longitude == null) return "belum_dipilih";
  const hasil = applyLokasiCoords(lokasi.latitude, lokasi.longitude);
  if (!hasil.ok) return hasil.reason === "outside_aceh" ? "luar_aceh" : "belum_dipilih";
  if (!lokasi.kabupaten_kota.trim()) return "kabupaten_kosong";
  return null;
}
