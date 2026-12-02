import type { LiveStats } from "@/lib/types";

/**
 * Same body as GET /api/stats/live when Supabase is missing or fails.
 * Every count is null: an invented "3 active incidents" used to reach
 * Tanggapi as if it were real data (P7-04).
 */
export const LIVE_STATS_FALLBACK: LiveStats = {
  activeIncidents: null,
  poskoCount: null,
  reportsLast24h: null,
  updatedAt: "2024-01-01T00:00:00.000Z",
};
