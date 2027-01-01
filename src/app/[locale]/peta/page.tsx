import type { Metadata } from "next";
import { judulHalaman } from "@/i18n/judul-halaman";
import { setRequestLocale } from "next-intl/server";
import { MapWorkspace } from "@/components/map/MapWorkspace";

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return judulHalaman(props, "peta");
}

export default async function PetaPage(
  props: {
    params: Promise<{ locale: string }>;
  }
) {
  const params = await props.params;
  setRequestLocale(params.locale);
  return <MapWorkspace />;
}
