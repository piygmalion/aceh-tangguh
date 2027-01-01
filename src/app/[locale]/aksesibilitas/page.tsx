import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { Link } from "@/i18n/routing";

const BATASAN = ["peta", "legenda", "grafik", "admin", "pembacaLayar"] as const;

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: "aksesibilitas" });
  return { title: t("title"), description: t("lead") };
}

export default async function AksesibilitasPage(props: {
  params: Promise<{ locale: string }>;
}) {
  const params = await props.params;
  setRequestLocale(params.locale);
  const t = await getTranslations("aksesibilitas");

  return (
    <>
      <SiteNav />
      <main id="konten" tabIndex={-1} className="mx-auto max-w-3xl px-4 pb-16 pt-28">
        <p className="text-sm text-[var(--text-dim)]">
          <Link href="/" className="hover:text-[var(--primary)]">
            {t("backHome")}
          </Link>
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight md:text-4xl">{t("title")}</h1>
        <p className="mt-4 text-base leading-relaxed text-[var(--text-dim)]">{t("lead")}</p>

        <article className="mt-10 space-y-8 text-[var(--text)]">
          <section>
            <h2 className="text-xl font-semibold tracking-tight">{t("status.title")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-dim)]">{t("status.body")}</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold tracking-tight">{t("batasan.title")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-dim)]">{t("batasan.lead")}</p>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-dim)]">
              {BATASAN.map((k) => (
                <li key={k}>{t(`batasan.${k}`)}</li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold tracking-tight">{t("alternatif.title")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-dim)]">
              {t("alternatif.body")}{" "}
              <Link href="/nomor-penting" className="font-medium text-[var(--text)] underline underline-offset-2">
                {t("alternatif.nomorPenting")}
              </Link>
              .
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold tracking-tight">{t("kontak.title")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-dim)]">{t("kontak.body")}</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold tracking-tight">{t("metode.title")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-dim)]">{t("metode.body")}</p>
          </section>

          <p className="text-sm text-[var(--text-dim)]">{t("diperbarui")}</p>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
