import type { Metadata } from "next";
import { judulHalaman } from "@/i18n/judul-halaman";
import { RemahRoti } from "@/components/RemahRoti";
import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { AnalisisWorkspace } from "@/components/analisis/AnalisisWorkspace";

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return judulHalaman(props, "analisisData");
}

export default async function AnalisisDataPage(
  props: {
    params: Promise<{ locale: string }>;
  }
) {
  const params = await props.params;
  setRequestLocale(params.locale);
  const nav = await getTranslations("nav");
  const t = await getTranslations("analisisData");
  const tn = await getTranslations("nav");

  return (
    <>
      <SiteNav />
      <main id="konten" tabIndex={-1} className="mx-auto max-w-6xl px-4 pb-16 pt-28">
        <RemahRoti items={[{ label: nav("home"), href: "/" }, { label: nav("data") }]} current={nav("analisisData")} />
        <p className="type-kicker mt-4 text-[var(--eyebrow)]">{t("kicker")}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-[var(--text-dim)]">
          {t("lead")}
        </p>
        <p className="mt-2 text-[0.8125rem] text-[var(--text-dim)]">{t("sourceStamp")}</p>
        <div className="mt-8">
          <Suspense fallback={<p className="text-sm text-[var(--text-dim)]">{t("loading")}</p>}>
            <AnalisisWorkspace />
          </Suspense>
        </div>
        <p className="sr-only">{tn("analisisData")}</p>
      </main>
      <SiteFooter />
    </>
  );
}
