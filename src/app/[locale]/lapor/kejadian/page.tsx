import type { Metadata } from "next";
import { judulHalaman } from "@/i18n/judul-halaman";
import { RemahRoti } from "@/components/RemahRoti";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { ReportKejadianForm } from "@/components/laporan/ReportKejadianForm";
import { StaticPreviewCallout } from "@/components/preview/StaticPreviewCallout";

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return judulHalaman(props, "laporKejadian");
}

export default async function LaporKejadianPage(
  props: {
    params: Promise<{ locale: string }>;
  }
) {
  const params = await props.params;
  setRequestLocale(params.locale);
  const nav = await getTranslations("nav");
  const t = await getTranslations("laporKejadian");
  const th = await getTranslations("laporHub");
  return (
    <>
      <SiteNav />
      <main id="konten" tabIndex={-1} className="mx-auto max-w-3xl px-4 pb-16 pt-28">
        <RemahRoti items={[{ label: nav("home"), href: "/" }, { label: nav("lapor"), href: "/lapor" }]} current={nav("laporKejadian")} />
        <header className="mb-8">
          <p className="type-kicker mb-2 text-[var(--eyebrow)]">{t("kicker")}</p>
          <h1 className="page-h1 mb-3">{t("title")}</h1>
          <p className="max-w-xl text-base leading-relaxed text-[var(--text-dim)]">{t("subtitle")}</p>
        </header>
        <StaticPreviewCallout />
        <ReportKejadianForm />
      </main>
      <SiteFooter />
    </>
  );
}
