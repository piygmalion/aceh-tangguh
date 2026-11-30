import { requireStaffPage } from "@/lib/auth/admin";
import { canAccessModule, isDesaRole, isKabScoped, isPenilaiPkd, isProvinsiOps } from "@/lib/sik/roles";
import { SikForbidden } from "@/components/sik/SikForbidden";
import { DestanaAdminPanel } from "@/components/sik/DestanaAdminPanel";

export default async function SikDestanaPage() {
  const { profile, roleModules } = await requireStaffPage();
  if (!canAccessModule(profile, "destana", roleModules)) return <SikForbidden />;
  return (
    <DestanaAdminPanel
      isDesa={isDesaRole(profile)}
      isKab={isKabScoped(profile)}
      isPenilai={isPenilaiPkd(profile) || isProvinsiOps(profile)}
      isProvinsi={isProvinsiOps(profile)}
      kodeDesa={profile.kodeDesaKelurahan}
    />
  );
}
