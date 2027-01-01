import type { Metadata } from "next";
import { judulHalaman } from "@/i18n/judul-halaman";
import { RemahRoti } from "@/components/RemahRoti";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { ReportPenangananForm } from "@/components/laporan/ReportPenangananForm";
import { StaticPreviewCallout } from "@/components/preview/StaticPreviewCallout";

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return judulHalaman(props, "laporPenanganan");
}

export default async function LaporPenangananPage(
  props: {
    params: Promise<{ locale: string }>;
  }
) {
  const params = await props.params;
  setRequestLocale(params.locale);
  const nav = await getTranslations("nav");
  return (
    <>
      <SiteNav />
      <main id="konten" tabIndex={-1} className="mx-auto max-w-2xl px-4 pb-16 pt-28">
        <RemahRoti items={[{ label: nav("home"), href: "/" }, { label: nav("lapor"), href: "/lapor" }]} current={nav("laporPenanganan")} />
        <StaticPreviewCallout />
        <ReportPenangananForm />
      </main>
      <SiteFooter />
    </>
  );
}
