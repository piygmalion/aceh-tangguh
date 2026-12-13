/**
 * Membaca keadaan data produksi untuk dinilai `evaluasi.ts`.
 * Semua bacaan hanya-baca: Supabase lewat kunci anon (kebijakan SELECT publik),
 * fixture lewat GitHub API, dan endpoint publik lewat GET biasa.
 * Tidak ada penulisan basis data, tidak ada secret yang dicetak.
 */
import type { BarisBrief, BarisCuaca, BarisMaritim, BarisOverlay, Gagal, Snapshot } from "./evaluasi";
import { bacaBerkasRepo } from "./github-api";
import { ENDPOINT_DIPANTAU, originSitus, supabasePublik } from "./konfigurasi";

function pesanGalat(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function pilihSupabase<T>(tabel: string, query: string): Promise<T[] | Gagal> {
  const sb = supabasePublik();
  if (!sb) return { gagal: "NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY belum diisi" };
  try {
    const response = await fetch(`${sb.url}/rest/v1/${tabel}?${query}`, {
      headers: { apikey: sb.anonKey, authorization: `Bearer ${sb.anonKey}`, accept: "application/json" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) return { gagal: `Supabase ${tabel} HTTP ${response.status}` };
    return (await response.json()) as T[];
  } catch (error) {
    return { gagal: `Supabase ${tabel}: ${pesanGalat(error)}` };
  }
}

async function bacaFixture(path: string, pilih: (json: Record<string, unknown>) => unknown): Promise<{ fetchedAt: string | null } | Gagal> {
  try {
    const json = JSON.parse(await bacaBerkasRepo(path)) as Record<string, unknown>;
    const nilai = pilih(json);
    return { fetchedAt: typeof nilai === "string" ? nilai : null };
  } catch (error) {
    return { gagal: `${path}: ${pesanGalat(error)}` };
  }
}

async function cekEndpoint(path: string): Promise<{ path: string; status: number | null; galat?: string }> {
  try {
    const response = await fetch(`${originSitus()}${path}`, {
      headers: { "user-agent": "penjaga-sik-aceh (pemantau kesegaran)" },
      redirect: "follow",
      signal: AbortSignal.timeout(20_000),
    });
    await response.body?.cancel();
    return { path, status: response.status };
  } catch (error) {
    return { path, status: null, galat: pesanGalat(error) };
  }
}

export async function ambilSnapshot(nowMs = Date.now()): Promise<Snapshot> {
  const tujuhHariLalu = new Date(nowMs - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [overlay, cuaca, maritim, dailyBrief, fixtureDibi, fixtureSipongi, endpoint] = await Promise.all([
    pilihSupabase<BarisOverlay>("overlay_live_refresh", "select=layer_key,refreshed_at,ok,feature_count,error"),
    pilihSupabase<BarisCuaca>("weather_forecasts", "select=kabupaten_kota,fetched_at,expires_at"),
    pilihSupabase<BarisMaritim>("maritime_forecast_cache", "select=kode,fetched_at"),
    pilihSupabase<BarisBrief>("daily_briefs", `select=brief_date,created_at&brief_date=gte.${tujuhHariLalu}&order=brief_date.desc`),
    bacaFixture("public/fixtures/dibi-aceh.json", (json) => (json.metadata as Record<string, unknown> | undefined)?.fetched_at),
    bacaFixture("public/fixtures/peringatan-sipongi.json", (json) => json.fetched_at),
    Promise.all(ENDPOINT_DIPANTAU.map(cekEndpoint)),
  ]);
  return {
    nowMs,
    overlay,
    cuaca,
    maritim,
    dailyBrief,
    fixtureDibi,
    fixtureSipongi,
    endpoint,
  };
}
