import { setRequestLocale } from "next-intl/server";
import { MapWorkspace } from "@/components/map/MapWorkspace";

export default async function PetaPage(
  props: {
    params: Promise<{ locale: string }>;
  }
) {
  const params = await props.params;
  setRequestLocale(params.locale);
  return <MapWorkspace />;
}
