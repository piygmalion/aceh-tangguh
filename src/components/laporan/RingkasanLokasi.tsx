"use client";

import { useTranslations } from "next-intl";
import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LokasiValue } from "@/components/laporan/GpsCapture";

type Props = {
  lokasi: LokasiValue;
  onUbah: () => void;
};

/**
 * Lokasi yang akan dikirim, ditampilkan lagi di langkah terakhir supaya pelapor
 * bisa memastikan titiknya benar sebelum menekan Kirim.
 */
export function RingkasanLokasi({ lokasi, onUbah }: Props) {
  const t = useTranslations("laporForm");
  const wilayah = [
    lokasi.desa,
    lokasi.kecamatan ? t("ringkasanKecamatan", { nama: lokasi.kecamatan }) : "",
    lokasi.kabupaten_kota,
  ]
    .map((bagian) => bagian.trim())
    .filter(Boolean)
    .join(", ");
  const koordinat =
    lokasi.latitude != null && lokasi.longitude != null
      ? `${lokasi.latitude.toFixed(5)}, ${lokasi.longitude.toFixed(5)}`
      : null;

  return (
    <div
      className="flex items-start justify-between gap-3 rounded-xl border border-input bg-background/30 p-4"
      data-testid="ringkasan-lokasi"
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <MapPin size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0">
          <p className="text-sm font-medium">{t("ringkasanJudul")}</p>
          <p className="mt-0.5 text-sm">{wilayah || t("ringkasanTanpaWilayah")}</p>
          {koordinat ? (
            <p className="mt-0.5 font-mono text-xs text-muted-foreground">{koordinat}</p>
          ) : null}
        </div>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={onUbah} className="shrink-0">
        {t("ringkasanUbah")}
      </Button>
    </div>
  );
}
