import { getTranslations, setRequestLocale } from "next-intl/server";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { DATA_SOURCES } from "@/lib/data-sources";
import { KELOMPOK_SUMBER, RINGKAS_SUMBER, labelTautan, teks } from "@/lib/data-sources-awam";
import { Link } from "@/i18n/routing";

export default async function SumberDataPage(
  props: {
    params: Promise<{ locale: string }>;
  }
) {
  const params = await props.params;
  setRequestLocale(params.locale);
  const t = await getTranslations("sumberData");
  const locale = params.locale;

  return (
    <>
      <SiteNav />
      <main id="konten" tabIndex={-1} className="mx-auto max-w-3xl px-4 pb-16 pt-28">
        <p className="text-sm text-[var(--text-dim)]">
          <Link href="/" className="hover:text-[var(--primary)]">
            {t("backHome")}
          </Link>
          {" · "}
          <Link href="/metodologi" className="hover:text-[var(--primary)]">
            {t("seeMetodologi")}
          </Link>
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight md:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[var(--text-dim)]">
          {t("lead")}
        </p>

        <nav aria-labelledby="daftar-isi-sumber" className="mt-8 rounded-2xl border border-[var(--glass-border)] p-5">
          <h2 id="daftar-isi-sumber" className="text-base font-semibold">
            {t("toc")}
          </h2>
          <ul className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {KELOMPOK_SUMBER.map((k) => (
              <li key={k.kunci}>
                <a href={`#${k.kunci}`} className="text-[var(--link)] underline underline-offset-4">
                  {teks(k.label, locale)}
                </a>{" "}
                <span className="text-[var(--text-dim)]">({k.ids.length})</span>
              </li>
            ))}
          </ul>
        </nav>

        {KELOMPOK_SUMBER.map((k) => (
          <section key={k.kunci} aria-labelledby={k.kunci} className="mt-12">
            <h2 id={k.kunci} className="scroll-mt-28 text-xl font-semibold tracking-tight">
              {teks(k.label, locale)}
            </h2>
            <ul className="mt-4 space-y-6">
              {k.ids.map((id) => {
                const entry = DATA_SOURCES.find((row) => row.id === id);
                const r = RINGKAS_SUMBER[id];
                if (!entry || !r) return null;
                const title = locale === "en" ? entry.titleEn : entry.titleId;
                return (
                  <li
                    key={entry.id}
                    id={entry.id}
                    className="scroll-mt-28 rounded-2xl border border-[var(--glass-border)] bg-[color:color-mix(in_srgb,var(--bg-raised)_40%,transparent)] p-5"
                  >
                    <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
                    <p className="mt-2 text-base leading-relaxed">{teks(r.apa, locale)}</p>
                    <dl className="mt-3 grid gap-2 text-sm text-[var(--text-dim)] [overflow-wrap:anywhere] sm:grid-cols-[9rem_1fr]">
                      <dt className="font-medium text-[var(--text)]">{t("dari")}</dt>
                      <dd>{teks(r.dari, locale)}</dd>
                      <dt className="font-medium text-[var(--text)]">{t("diperbarui")}</dt>
                      <dd>{teks(r.diperbarui, locale)}</dd>
                      <dt className="font-medium text-[var(--text)]">{t("dipakai")}</dt>
                      <dd>{teks(r.dipakai, locale)}</dd>
                      {entry.href ? (
                        <>
                          <dt className="font-medium text-[var(--text)]">{t("link")}</dt>
                          <dd>
                            <a
                              href={entry.href}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[var(--link)] underline underline-offset-2"
                            >
                              {t("bukaSumber", { situs: labelTautan(entry.href) })}
                            </a>
                          </dd>
                        </>
                      ) : null}
                    </dl>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

        <p className="mt-10 text-sm leading-relaxed text-[var(--text-dim)]">
          {t("disclaimer")}
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
