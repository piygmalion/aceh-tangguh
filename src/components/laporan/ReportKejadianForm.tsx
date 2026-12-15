"use client";

import { useState } from "react";
import { ArrowLeft, CheckCircle2, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { FormFieldRenderer } from "@/components/laporan/FormFieldRenderer";
import { GpsCapture, type LokasiValue } from "@/components/laporan/GpsCapture";
import { RingkasanLokasi } from "@/components/laporan/RingkasanLokasi";
import { ReporterFields, type ReporterValue } from "@/components/laporan/ReporterFields";
import { Link } from "@/i18n/routing";
import {
  getKejadianFields,
  getKejadianJenisList,
  type JenisBencana,
} from "@/lib/laporan/definitions";
import { pesanGalatApi } from "@/lib/laporan/api-error";
import { periksaLokasi, type MasalahLokasi } from "@/lib/laporan/gps-lokasi";
import { fetchPublicApi } from "@/lib/preview/public-api";
import { cn } from "@/lib/utils";

const STEPS = ["lokasi", "jenis", "pelapor"] as const;

// Tanpa titik atau kabupaten bawaan: dulu formulir mulai di Banda Aceh, sehingga
// laporan bisa terkirim dengan lokasi yang tidak pernah dipilih pelapor.
const LOKASI_AWAL: LokasiValue = {
  latitude: null,
  longitude: null,
  kabupaten_kota: "",
  kecamatan: "",
  desa: "",
};

const PELAPOR_KOSONG: ReporterValue = {
  nama: "",
  nik: "",
  telepon: "",
  email: "",
  kontak_darurat: "",
};

export function ReportKejadianForm() {
  const t = useTranslations("laporKejadian");
  const tForm = useTranslations("laporForm");
  const jenisList = getKejadianJenisList();
  const [jenis, setJenis] = useState<JenisBencana>("banjir");
  const [step, setStep] = useState(0);
  const [lokasi, setLokasi] = useState<LokasiValue>(LOKASI_AWAL);
  const [pelapor, setPelapor] = useState<ReporterValue>(PELAPOR_KOSONG);
  const [jawaban, setJawaban] = useState<Record<string, unknown>>({});
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  // Galat dan nomor laporan harus terlihat. Dulu status diisi tetapi tidak
  // pernah dirender, jadi warga tidak tahu laporannya gagal atau berhasil (B-P6-01).
  const [galat, setGalat] = useState<string | null>(null);
  const [nomorLaporan, setNomorLaporan] = useState<string | null>(null);
  const [galatLokasi, setGalatLokasi] = useState<MasalahLokasi | null>(null);
  const masalahLokasi = periksaLokasi(lokasi);

  // Semua jalan keluar dari langkah Lokasi (tombol Lanjut, penanda langkah,
  // tombol Kirim) lewat sini, jadi lokasi bawaan tidak bisa terlewati.
  function keLangkah(tujuan: number) {
    if (tujuan > 0 && masalahLokasi) {
      setGalatLokasi(masalahLokasi);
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

  const fields = getKejadianFields(jenis);
  const jenisMeta = jenisList.find((j) => j.kode === jenis);

  function laporanBaru() {
    setNomorLaporan(null);
    setGalat(null);
    setLokasi(LOKASI_AWAL);
    setGalatLokasi(null);
    setPelapor(PELAPOR_KOSONG);
    setJawaban({});
    setConsent(false);
    setStep(0);
  }

  async function submit() {
    setGalat(null);
    if (!/^\d{16}$/.test(pelapor.nik)) {
      setGalat(t("needNik"));
      return;
    }
    if (!pelapor.telepon && !pelapor.email) {
      setGalat(t("needContact"));
      return;
    }
    if (!keLangkah(2)) return;
    setBusy(true);
    try {
      const res = await fetchPublicApi("/api/laporan/kejadian", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jenis_bencana: jenis,
          lokasi,
          pelapor: {
            nama: pelapor.nama,
            nik: pelapor.nik,
            telepon: pelapor.telepon || undefined,
            email: pelapor.email || undefined,
            kontak_darurat: pelapor.kontak_darurat || undefined,
          },
          jawaban,
          addendum: jawaban.addendum as string | undefined,
          consent: true,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setGalat(pesanGalatApi(json, t("genericError")));
        return;
      }
      setNomorLaporan(String(json?.nomor_laporan ?? ""));
    } catch {
      setGalat(t("genericError"));
    } finally {
      setBusy(false);
    }
  }

  if (nomorLaporan !== null) {
    return (
      <div
        role="status"
        className="glass flex flex-col items-center gap-4 rounded-2xl border border-input p-6 text-center sm:p-8"
      >
        <CheckCircle2 className="size-10 text-primary" aria-hidden />
        <h2 className="text-xl font-semibold">{t("successTitle")}</h2>
        <p className="text-sm text-muted-foreground">{t("success")}</p>
        <p className="font-mono text-2xl font-semibold tracking-wide">{nomorLaporan}</p>
        <p className="max-w-prose text-sm text-muted-foreground">{t("successBody")}</p>
        <Button type="button" variant="outline" onClick={laporanBaru}>
          {t("anotherReport")}
        </Button>
      </div>
    );
  }

  return (
    <div>
      {/* Native <ol>/<li> instead of role="listitem" on a <button>, which hid
          the button role from screen readers (WCAG 4.1.2). */}
      <ol className="mb-8 flex flex-wrap items-center gap-2" aria-label={t("stepsAria")}>
        {STEPS.map((key, i) => (
          <li key={key} className="flex items-center gap-2">
            {i > 0 ? <span className="hidden text-white/20 sm:inline" aria-hidden>—</span> : null}
            <button
              type="button"
              aria-current={step === i ? "step" : undefined}
              className={cn("step-pill", step === i && "is-active")}
              onClick={() => keLangkah(i)}
            >
              <span className="step-num">{i + 1}</span>
              {t(`step.${key}`)}
            </button>
          </li>
        ))}
      </ol>

      <div className="glass flex flex-col gap-6 rounded-2xl border border-input p-5 sm:p-8">
        {step === 0 && (
          <FieldGroup className="gap-4">
            <GpsCapture
              value={lokasi}
              onChange={(next) => {
                setLokasi(next);
                setGalatLokasi(null);
              }}
            />
            {galatLokasi ? <FieldError>{teksGalatLokasi(galatLokasi)}</FieldError> : null}
            <Button type="button" onClick={() => keLangkah(1)} className="w-full">
              {t("next")}
            </Button>
          </FieldGroup>
        )}

        {step === 1 && (
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel>{t("chooseJenis")}</FieldLabel>
              <div className="flex flex-wrap gap-2" role="group" aria-label={t("chooseJenis")}>
                {jenisList.map((j) => (
                  <button
                    key={j.kode}
                    type="button"
                    aria-pressed={jenis === j.kode}
                    onClick={() => {
                      setJenis(j.kode as JenisBencana);
                      setJawaban({});
                    }}
                    className="jenis-chip"
                  >
                    {j.nama}
                  </button>
                ))}
              </div>
            </Field>
            {jenisMeta ? <p className="text-sm text-muted-foreground">{jenisMeta.deskripsi}</p> : null}
            <FormFieldRenderer
              fields={fields}
              values={jawaban}
              laporanTipe="kejadian"
              onChange={(k, v) => setJawaban((prev) => ({ ...prev, [k]: v }))}
            />
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setStep(0)}>
                {t("back")}
              </Button>
              <Button type="button" onClick={() => keLangkah(2)} className="flex-1">
                {t("next")}
              </Button>
            </div>
          </FieldGroup>
        )}

        {step === 2 && (
          <form
            className="contents"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
          <FieldGroup className="gap-4">
            <RingkasanLokasi lokasi={lokasi} onUbah={() => keLangkah(0)} />
            <ReporterFields value={pelapor} onChange={setPelapor} />
            <Field
              orientation="horizontal"
              className="cursor-pointer items-start rounded-xl border border-input bg-background/30 p-4"
            >
              <input
                id="kejadian-consent"
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
              />
              <FieldLabel htmlFor="kejadian-consent" className="font-normal leading-relaxed text-muted-foreground">
                {t("consent")}
              </FieldLabel>
            </Field>
            {galat ? <FieldError>{galat}</FieldError> : null}
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Button type="button" variant="ghost" onClick={() => setStep(1)} data-icon="inline-start">
                <ArrowLeft />
                {t("back")}
              </Button>
              <Button
                type="submit"
                disabled={busy || !consent}
                data-icon={busy ? "inline-start" : "inline-end"}
              >
                {busy ? <Spinner /> : null}
                {t("submit")}
                {busy ? null : <Send />}
              </Button>
            </div>
          </FieldGroup>
          </form>
        )}
      </div>

      <p className="mt-6 text-center text-[0.8125rem] leading-relaxed text-muted-foreground">
        {t("emergencyNote")}{" "}
        <Link href="/nomor-penting" className="font-semibold text-primary hover:underline">
          {t("emergencyLink")}
        </Link>
      </p>
    </div>
  );
}
