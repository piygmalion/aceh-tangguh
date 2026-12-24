import { Map, Megaphone, Phone } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { Link } from "@/i18n/routing";

/** Halaman 404 berlocale: navigasi situs tetap ada dan tiga tujuan utama (audit desain 2026-12-18 #10). */
export default async function TidakDitemukan() {
  const t = await getTranslations("notFound");
  const merek = await getTranslations("meta");
  const tujuan = [
    { href: "/peta" as const, label: t("peta"), Icon: Map },
    { href: "/lapor" as const, label: t("lapor"), Icon: Megaphone },
    { href: "/nomor-penting" as const, label: t("nomorPenting"), Icon: Phone },
  ];
  return (
    <>
      {/* not-found bersarang tidak menerima generateMetadata; React 19 mengangkat <title> ke head. */}
      <title>{`${t("title")} · ${merek("title")}`}</title>
      <SiteNav />
      <main id="konten" tabIndex={-1} className="mx-auto max-w-3xl px-4 pb-16 pt-28">
        <p className="type-kicker text-[var(--eyebrow)]">404</p>
        <h1 className="page-h1 mt-2">{t("title")}</h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--text-dim)]">{t("lead")}</p>
        <ul className="mt-8 grid gap-3 sm:grid-cols-3">
          {tujuan.map(({ href, label, Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border)] px-4 py-3 font-medium text-[var(--link)] underline-offset-4 transition-colors hover:bg-[var(--surface-raised)] hover:underline"
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-8">
          <Link href="/" className="text-[var(--link)] underline underline-offset-4">
            {t("home")}
          </Link>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
