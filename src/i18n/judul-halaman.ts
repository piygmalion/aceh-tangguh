import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

/**
 * Judul tab per halaman dari `meta.halaman.<kunci>`. Template `%s · SIK Aceh`
 * di `src/app/[locale]/layout.tsx` menambahkan merek.
 */
export async function judulHalaman(
  props: { params: Promise<{ locale: string }> },
  kunci: string,
): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale: locale === "en" ? "en" : "id", namespace: "meta.halaman" });
  return { title: t(kunci) };
}
