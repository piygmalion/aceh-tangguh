import type { ReactNode } from "react";
import { setRequestLocale } from "next-intl/server";
import { SiteNav } from "@/components/SiteNav";

// Ekspor statis memarkir folder admin ini (scripts/run-next-build.mjs).
export const dynamic = "force-dynamic";

export default async function AdminRootLayout(
  props: {
    children: ReactNode;
    params: Promise<{ locale: string }>;
  }
) {
  const params = await props.params;

  const {
    children
  } = props;

  setRequestLocale(params.locale);
  return (
    <>
      <SiteNav />
      {children}
    </>
  );
}
