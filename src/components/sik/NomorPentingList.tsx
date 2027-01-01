"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription } from "@/components/ui/empty";
import { GlassPanel } from "@/components/ui/GlassPanel";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchPublicApi } from "@/lib/preview/public-api";
import { daftarKabupaten, kelompokkanPerWilayah, normalisasiTelepon, type NomorItem } from "@/lib/telepon";
import { TYPE_FLOOR_CLASS } from "@/lib/type-floor";
import { cn } from "@/lib/utils";

const selectClass =
  "h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-raised)] px-3 text-[0.9375rem] text-[var(--text)] [color-scheme:inherit] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] sm:w-72";

export function NomorPentingList() {
  const t = useTranslations("nomorPentingPublic");
  const [kabupaten, setKabupaten] = useState<string | null>(null);
  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ["nomor-penting"],
    queryFn: async () => {
      const res = await fetchPublicApi("/api/sik/public?kind=nomor-penting");
      if (!res.ok) throw new Error("nomor");
      return res.json() as Promise<{ items: NomorItem[] }>;
    },
  });

  const items = useMemo(() => data?.items ?? [], [data]);
  const kabupatenList = useMemo(() => daftarKabupaten(items), [items]);
  const tampil = useMemo(() => kelompokkanPerWilayah(items, kabupaten), [items, kabupaten]);

  if (isPending) {
    return (
      <div className="grid gap-3 md:grid-cols-2" aria-busy="true">
        <p className="sr-only" role="status">
          {t("loading")}
        </p>
        {[0, 1, 2, 3].map((i) => (
          <GlassPanel key={i} className="flex flex-col gap-2 p-4">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-5 w-28" />
          </GlassPanel>
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <Empty className="border border-[var(--border)]" role="alert">
        <EmptyDescription>{t("error")}</EmptyDescription>
        <Button type="button" variant="outline" onClick={() => refetch()} disabled={isFetching}>
          {t("retry")}
        </Button>
      </Empty>
    );
  }

  if (items.length === 0) {
    return <p className="text-sm text-[var(--text-dim)]">{t("empty")}</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      {kabupatenList.length > 0 ? (
        <div>
          <label
            htmlFor="nomor-penting-kabupaten"
            className={cn("mb-1.5 block font-medium text-[var(--text-dim)]", TYPE_FLOOR_CLASS)}
          >
            {t("filterLabel")}
          </label>
          <select
            id="nomor-penting-kabupaten"
            className={selectClass}
            value={kabupaten ?? ""}
            onChange={(e) => setKabupaten(e.target.value || null)}
          >
            <option value="">{t("filterAll")}</option>
            {kabupatenList.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      <ul className="grid gap-3 md:grid-cols-2">
        {tampil.map((row) => {
          const nomor = normalisasiTelepon(row.telepon);
          return (
            <li key={row.id}>
              <GlassPanel className="flex h-full flex-col gap-1 p-4">
                <p className={cn("uppercase text-[var(--text-dim)]", TYPE_FLOOR_CLASS)}>{row.kategori}</p>
                <p className="font-semibold">{row.nama}</p>
                {nomor.tel ? (
                  <a
                    href={`tel:${nomor.tel}`}
                    aria-label={t("callAria", { nama: row.nama, nomor: nomor.tampil })}
                    className="mt-1 inline-flex min-h-11 w-fit items-center gap-2 rounded-lg text-lg font-semibold tabular-nums text-[var(--link)] underline decoration-1 underline-offset-4 hover:decoration-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
                  >
                    <Phone aria-hidden className="size-4 shrink-0" />
                    {nomor.tampil}
                  </a>
                ) : (
                  <p className="mt-1 text-sm">{nomor.tampil}</p>
                )}
                {row.kabupaten ? (
                  <p className={cn("text-[var(--text-dim)]", TYPE_FLOOR_CLASS)}>{row.kabupaten}</p>
                ) : null}
              </GlassPanel>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
