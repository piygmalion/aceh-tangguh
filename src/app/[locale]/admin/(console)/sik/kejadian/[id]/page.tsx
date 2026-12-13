import { requireStaffPage } from "@/lib/auth/admin";
import { canAccessModule, isProvinsiOps } from "@/lib/sik/roles";
import { SikForbidden } from "@/components/sik/SikForbidden";
import { KejadianOpsDetail } from "@/components/sik/KejadianOpsDetail";

export default async function SikKejadianDetailPage(
  props: {
    params: Promise<{ id: string }>;
  }
) {
  const params = await props.params;
  const { profile, roleModules } = await requireStaffPage();
  if (!canAccessModule(profile, "kejadian", roleModules)) return <SikForbidden />;
  return <KejadianOpsDetail id={params.id} canLockStatis={isProvinsiOps(profile)} />;
}
