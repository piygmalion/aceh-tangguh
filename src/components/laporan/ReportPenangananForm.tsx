"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { FormFieldRenderer } from "@/components/laporan/FormFieldRenderer";
import { GpsCapture, type LokasiValue } from "@/components/laporan/GpsCapture";
import { RingkasanLokasi } from "@/components/laporan/RingkasanLokasi";
import { ReporterFields, type ReporterValue } from "@/components/laporan/ReporterFields";
import { getPenangananFields } from "@/lib/laporan/definitions";
import { pesanGalatApi } from "@/lib/laporan/api-error";
import { periksaLokasi, type MasalahLokasi } from "@/lib/laporan/gps-lokasi";
import { fetchPublicApi } from "@/lib/preview/public-api";

export function ReportPenangananForm() {
  const t = useTranslations("laporPenanganan");
  const tForm = useTranslations("laporForm");
  const fields = getPenangananFields();
  const [step, setStep] = useState(0);
  // Tanpa titik bawaan; pelapor harus menandai lokasi sendiri.
  const [lokasi, setLokasi] = useState<LokasiValue>({
    latitude: null,
    longitude: null,
    kabupaten_kota: "",
    kecamatan: "",
    desa: "",
  });
  const [pelapor, setPelapor] = useState<ReporterValue>({
    nama: "",
    nik: "",
    telepon: "",
    email: "",
    kontak_darurat: "",
  });
  const [jawaban, setJawaban] = useState<Record<string, unknown>>({});
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [galatLokasi, setGalatLokasi] = useState<MasalahLokasi | null>(null);

  function keLangkah(tujuan: number) {
    const masalah = periksaLokasi(lokasi);
    if (tujuan > 0 && masalah) {
      setGalatLokasi(masalah);
      setStep(0);
      return false;
    }
    setGalatLokasi(null);
    setStep(tujuan);
    return true;
  }

  function teksGalatLokasi(masalah: MasalahLokasi): string {
    if (masalah === "luar_aceh") return tForm("gpsOutsideAceh");
    if (masalah === "kabupaten_kosong") return tForm("kabupatenBelumDipilih");
    return tForm("lokasiBelumDipilih");
  }

  function fieldValue(key: string) {
    return jawaban[key];
  }

  async function submit() {
    setStatus(null);
    if (!keLangkah(2)) return;
    if (!pelapor.telepon && !pelapor.email) {
      setStatus(t("needContact"));
      return;
    }
    const deskripsi = String(jawaban.deskripsi_penanganan ?? "");
    if (deskripsi.length < 50) {
      setStatus(t("deskripsiMin"));
      return;
    }
    setBusy(true);
    try {
      const res = await fetchPublicApi("/api/laporan/penanganan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jenis_bencana: fieldValue("jenis_bencana"),
          tipe_laporan: fieldValue("tipe_laporan"),
          tanggal_penanganan: fieldValue("tanggal_penanganan"),
          jam_penanganan: fieldValue("jam_penanganan") || undefined,
          fase_penanganan: fieldValue("fase_penanganan") || undefined,
          status_kebutuhan_sisa: fieldValue("status_kebutuhan_sisa") || undefined,
          lokasi,
          pelapor: {
            nama: pelapor.nama,
            nik: pelapor.nik,
            telepon: pelapor.telepon || undefined,
            email: pelapor.email || undefined,
            kontak_darurat: pelapor.kontak_darurat || undefined,
          },
          deskripsi_penanganan: deskripsi,
          pelaku_penanganan: (fieldValue("pelaku_penanganan") as string[]) ?? [],
          jenis_bantuan: (fieldValue("jenis_bantuan") as string[]) ?? [],
          jumlah_penerima_estimasi: fieldValue("jumlah_penerima_estimasi") as number | undefined,
          rating_kepuasan: fieldValue("rating_kepuasan") as number | undefined,
          jawaban,
          addendum: jawaban.addendum as string | undefined,
          consent: true,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(pesanGalatApi(json, "Laporan gagal terkirim. Coba lagi."));
      setStatus(`${t("success")} ${json.nomor_laporan}. ${t("notOnMap")}`);
      setStep(0);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 rounded-2xl border border-input bg-card p-6">
      <div>
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
        <p className="mt-2 text-sm text-muted-foreground">{t("notOnMap")}</p>
      </div>

      {step === 0 && (
        <FieldGroup className="gap-4">
          <GpsCapture
            value={lokasi}
            onChange={(next) => {
              setLokasi(next);
              setGalatLokasi(null);
            }}
          />
          <ReporterFields value={pelapor} onChange={setPelapor} />
          {galatLokasi ? <FieldError>{teksGalatLokasi(galatLokasi)}</FieldError> : null}
          <Button type="button" onClick={() => keLangkah(1)} className="w-full">{t("next")}</Button>
        </FieldGroup>
      )}

      {step === 1 && (
        <FieldGroup className="gap-4">
          <FormFieldRenderer
            fields={fields.filter((f) => !["foto", "video", "addendum", "kebutuhan_mendesak", "akses_kendaraan_roda_empat"].includes(f.field_key))}
            values={jawaban}
            laporanTipe="penanganan"
            onChange={(k, v) => setJawaban((prev) => ({ ...prev, [k]: v }))}
          />
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setStep(0)}>{t("back")}</Button>
            <Button type="button" onClick={() => keLangkah(2)} className="flex-1">{t("next")}</Button>
          </div>
        </FieldGroup>
      )}

      {step === 2 && (
        <FieldGroup className="gap-4">
          <RingkasanLokasi lokasi={lokasi} onUbah={() => keLangkah(0)} />
          <FormFieldRenderer
            fields={fields.filter((f) => ["foto", "video", "addendum"].includes(f.field_key))}
            values={jawaban}
            laporanTipe="penanganan"
            onChange={(k, v) => setJawaban((prev) => ({ ...prev, [k]: v }))}
          />
          <Field
            orientation="horizontal"
            className="cursor-pointer items-start rounded-xl border border-input bg-background/30 p-4"
          >
            <input
              id="penanganan-consent"
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
            />
            <FieldLabel htmlFor="penanganan-consent" className="font-normal leading-relaxed text-muted-foreground">
              {t("consent")}
            </FieldLabel>
          </Field>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setStep(1)}>{t("back")}</Button>
            <Button
              type="button"
              disabled={busy || !consent}
              onClick={submit}
              className="flex-1"
              data-icon={busy ? "inline-start" : undefined}
            >
              {busy ? <Spinner /> : null}
              {t("submit")}
            </Button>
          </div>
        </FieldGroup>
      )}

      {status ? <FieldError className="text-muted-foreground">{status}</FieldError> : null}
    </div>
  );
}
