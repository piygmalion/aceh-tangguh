import type { Metadata } from "next";
import { judulHalaman } from "@/i18n/judul-halaman";
import { RemahRoti } from "@/components/RemahRoti";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return judulHalaman(props, "metodologi");
}

export default async function MetodologiPage(
  props: {
    params: Promise<{ locale: string }>;
  }
) {
  const params = await props.params;
  setRequestLocale(params.locale);
  const nav = await getTranslations("nav");
  const t = await getTranslations("metodologi");

  return (
    <>
      <SiteNav />
      <main id="konten" tabIndex={-1} className="mx-auto max-w-3xl px-4 pb-16 pt-28">
        <RemahRoti items={[{ label: nav("home"), href: "/" }, { label: nav("sumberData"), href: "/sumber-data" }]} current={nav("metodologi")} />
        <h1 className="mt-4 text-3xl font-semibold tracking-tight md:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[var(--text-dim)]">
          {t("lead")}
        </p>

        <article className="prose-docs mt-10 space-y-8 text-[var(--text)]">
          <section>
            <h2 className="text-xl font-semibold tracking-tight">{t("s1.title")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-dim)]">
              {t("s1.body")}
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold tracking-tight">{t("s2.title")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-dim)]">
              {t("s2.body")}
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold tracking-tight">{t("s3.title")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-dim)]">
              {t("s3.body")}
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold tracking-tight">{t("s4.title")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-dim)]">
              {t("s4.body")}
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold tracking-tight">{t("s5.title")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-dim)]">
              {t("s5.body")}
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold tracking-tight">{t("s6.title")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-dim)]">
              {t("s6.body")}
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold tracking-tight">{t("s7.title")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-dim)]">
              {t("s7.body")}
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold tracking-tight">{t("s8.title")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-dim)]">
              {t("s8.body")}
            </p>
          </section>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
