import type { Metadata } from "next";
import { judulHalaman } from "@/i18n/judul-halaman";
import { RemahRoti } from "@/components/RemahRoti";
import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { KejadianTable } from "@/components/kejadian/KejadianTable";

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return judulHalaman(props, "dataBencana");
}

export default async function DataBencanaPage(
  props: {
    params: Promise<{ locale: string }>;
  }
) {
  const params = await props.params;
  setRequestLocale(params.locale);
  const nav = await getTranslations("nav");
  const t = await getTranslations("dataBencana");
  const tn = await getTranslations("nav");

  return (
    <>
      <SiteNav />
      <main id="konten" tabIndex={-1} className="mx-auto max-w-6xl px-4 pb-16 pt-28">
        <RemahRoti items={[{ label: nav("home"), href: "/" }, { label: nav("data") }]} current={nav("dataBencana")} />
        <h1 className="mt-4 text-3xl font-semibold tracking-tight md:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-[var(--text-dim)]">
          {t("lead")}
        </p>
        <div className="mt-8">
          <Suspense fallback={<p className="text-sm text-[var(--text-dim)]">{t("loading")}</p>}>
            <KejadianTable />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}