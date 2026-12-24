import type { Metadata } from "next";
import { judulHalaman } from "@/i18n/judul-halaman";
import { RemahRoti } from "@/components/RemahRoti";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { PelatihanPublic } from "@/components/sik/PelatihanPublic";

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return judulHalaman(props, "pelatihan");
}

export default async function PelatihanPage(props: { params: Promise<{ locale: string }> }) {
  const params = await props.params;
  setRequestLocale(params.locale);
  const nav = await getTranslations("nav");
  const t = await getTranslations("pelatihanPublic");
  return (
    <>
      <SiteNav />
      <main id="konten" tabIndex={-1} className="mx-auto max-w-6xl px-4 pb-16 pt-28">
        <RemahRoti items={[{ label: nav("home"), href: "/" }, { label: nav("siaga") }]} current={nav("pelatihan")} />
        <h1 className="mt-4 text-3xl font-semibold">{t("title")}</h1>
        <p className="mt-3 max-w-3xl text-[var(--text-dim)]">{t("lead")}</p>
        <div className="mt-8">
          <PelatihanPublic />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
