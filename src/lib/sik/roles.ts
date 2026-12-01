import type { AdminRole } from "@/lib/supabase/types";
import type { AdminProfile } from "@/lib/auth/types";
import { kabScopeEqualsRow } from "@/lib/sik/kab-scope";

export const SIK_ROLES = [
  "super_admin",
  "admin",
  "admin_provinsi",
  "admin_kabkota",
  "admin_desa",
  "penilai_pkd",
  "admin_rr",
] as const satisfies readonly AdminRole[];

export type SikModule =
  | "overview"
  | "moderasi"
  | "kejadian"
  | "logistik"
  | "master"
  | "destana"
  | "rehab"
  | "disabilitas"
  | "publikCms"
  | "cms"
  | "database"
  | "dailyBrief";

export const SIK_MODULES: readonly SikModule[] = [
  "overview",
  "moderasi",
  "kejadian",
  "logistik",
  "master",
  "destana",
  "rehab",
  "disabilitas",
  "publikCms",
  "cms",
  "database",
  "dailyBrief",
];

export type RoleModuleOverlay = ReadonlyMap<string, boolean>;

export function roleModuleKey(role: AdminRole, module: SikModule): string {
  return `${normalizedRole(role) ?? role}:${module}`;
}

export function overlayFromRows(
  rows: Array<{ role: string; module: string; allowed: boolean }>,
): RoleModuleOverlay {
  const map = new Map<string, boolean>();
  const dariBarisPersis = new Set<string>();
  for (const row of rows) {
    const role = normalizedRole(row.role as AdminRole);
    if (!role || !SIK_MODULES.includes(row.module as SikModule)) continue;
    const key = roleModuleKey(role, row.module as SikModule);
    // Baris peran persis (mis. admin_provinsi) selalu menang atas baris alias lama
    // ('admin'), apa pun urutan baris dari database. Sama dengan sik_can di SQL.
    const persis = row.role === role;
    if (!persis && dariBarisPersis.has(key)) continue;
    if (persis) dariBarisPersis.add(key);
    map.set(key, row.allowed);
  }
  return map;
}

export function defaultModuleAllowed(role: AdminRole, module: SikModule): boolean {
  const normalized = normalizedRole(role);
  if (!normalized) return false;
  if (normalized === "super_admin") return true;
  switch (module) {
    case "overview":
      return true;
    case "moderasi":
    case "kejadian":
    case "logistik":
      return normalized === "admin_provinsi" || normalized === "admin_kabkota";
    case "master":
      return normalized === "admin_provinsi";
    case "destana":
      return (
        normalized === "admin_provinsi" ||
        normalized === "admin_kabkota" ||
        normalized === "admin_desa" ||
        normalized === "penilai_pkd"
      );
    case "rehab":
      return normalized === "admin_rr" || normalized === "admin_provinsi" || normalized === "admin_kabkota";
    case "disabilitas":
    case "publikCms":
      return normalized === "admin_provinsi" || normalized === "admin_kabkota";
    case "cms":
    case "database":
      return false;
    case "dailyBrief":
      return normalized === "admin_provinsi";
    default:
      return false;
  }
}

const ALL_STAFF = new Set<AdminRole>(SIK_ROLES);

/** Legacy `admin` is treated as provincial operator. */
export function normalizedRole(role: AdminRole | null | undefined): AdminRole | null {
  if (!role) return null;
  if (role === "admin") return "admin_provinsi";
  return role;
}

export function isSikStaff(profile: AdminProfile | null): boolean {
  return Boolean(profile && ALL_STAFF.has(profile.role));
}

export function isProvinsiOps(profile: AdminProfile | null): boolean {
  const role = normalizedRole(profile?.role);
  return role === "super_admin" || role === "admin_provinsi";
}

/** Kunci / buka data statis Juklak (walidata daerah). */
export function canLockStatis(profile: AdminProfile | null): boolean {
  return isProvinsiOps(profile);
}

export function isKabScoped(profile: AdminProfile | null): boolean {
  return normalizedRole(profile?.role) === "admin_kabkota";
}

export function isDesaRole(profile: AdminProfile | null): boolean {
  return normalizedRole(profile?.role) === "admin_desa";
}

export function isPenilaiPkd(profile: AdminProfile | null): boolean {
  const role = normalizedRole(profile?.role);
  return role === "penilai_pkd" || role === "super_admin";
}

export function canAccessModule(
  profile: AdminProfile | null,
  module: SikModule,
  overlay?: RoleModuleOverlay | null,
): boolean {
  if (!profile) return false;
  const role = normalizedRole(profile.role);
  if (!role) return false;
  if (role === "super_admin") return true;
  if (overlay) {
    const hit = overlay.get(roleModuleKey(role, module));
    if (hit !== undefined) return hit;
  }
  return defaultModuleAllowed(role, module);
}

export function defaultSikHome(profile: AdminProfile): "/admin" | "/admin/sik/destana" | "/admin/sik/rehab" {
  const role = normalizedRole(profile.role);
  if (role === "admin_desa" || role === "penilai_pkd") return "/admin/sik/destana";
  if (role === "admin_rr") return "/admin/sik/rehab";
  return "/admin";
}

export function scopeKabupaten(profile: AdminProfile | null): string | null {
  if (!isKabScoped(profile)) return null;
  return profile?.kodeKabupaten?.trim() || profile?.kabupaten?.trim() || null;
}

export function scopeDesa(profile: AdminProfile | null): string | null {
  if (!isDesaRole(profile)) return null;
  return profile?.kodeDesaKelurahan?.trim() || null;
}

export function matchesKabScope(
  profile: AdminProfile | null,
  row: { kode_kabupaten?: string | null; kabupaten?: string | null }
): boolean {
  if (!isKabScoped(profile)) return true;
  const scope = scopeKabupaten(profile);
  if (!scope) return false;
  return kabScopeEqualsRow(scope, row);
}

export type ScopeDecision =
  | { ok: true }
  | { ok: false; status: 403 | 409; error: string };

export function authorizeKejadianDelete(
  profile: AdminProfile | null,
  row: {
    kode_kabupaten?: string | null;
    kabupaten?: string | null;
    fase_data?: string | null;
  }
): ScopeDecision {
  if (!matchesKabScope(profile, row)) {
    return { ok: false, status: 403, error: "forbidden" };
  }
  if (row.fase_data === "statis" && !canLockStatis(profile)) {
    return { ok: false, status: 409, error: "Data statis terkunci" };
  }
  return { ok: true };
}

export function authorizeDampakRead(
  profile: AdminProfile | null,
  row: { kode_kabupaten?: string | null; kabupaten?: string | null }
): ScopeDecision {
  if (!matchesKabScope(profile, row)) {
    return { ok: false, status: 403, error: "forbidden" };
  }
  return { ok: true };
}
