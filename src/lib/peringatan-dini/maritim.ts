import { ACEH_PERAIRAN_CODES } from "@/lib/overlay-layers";
import { maritimeExpiresAt } from "@/lib/maritime";
import { readMaritimeWarningStatus } from "@/lib/maritime-warning-index";
import {
  MARITIME_WARNING_STATUS_ID,
  type MaritimCard,
  type PeringatanSource,
} from "@/lib/peringatan-dini-types";
import { createServerClient, createServiceClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/types";
import { parseNuxtData } from "@/lib/maritime-www";
import { ringkasHalaman } from "@/lib/sumber-diagnosa";
import {
  BMKG_WARNINGS_JSON_URL,
  buildMaritimCardFromWaters,
  filterAcehBulletinWaters,
  parsedPdgtFromRegions,
  parsePdgtBulletin,
  PDGT_NASIONAL_URL,
  regionsFromNuxtPayload,
  regionsFromWarningsJson,
  unavailableMaritimCard,
  type ParsedPdgt,
  type ParsedPdgtWater,
} from "./maritim-parse";

const UA =
  "AcehTangguh/0.1 (+https://github.com/piygmalion/aceh-tangguh; BMKG Maritim PDGT)";

export type MaritimeWarningRefresh = {
  ok: boolean;
  source: string;
  count: number;
  error?: string;
};

function waterExternalId(water: ParsedPdgtWater, parsed: ParsedPdgt): string {
  const slug = (water.kode ?? water.nama).toLowerCase().replace(/[^a-z0-9.]+/g, "-");
  return `${parsed.no_surat ?? "pdgt"}:${slug}:${parsed.valid_from ?? "open"}`;
}

export async function getMaritimPeringatan(): Promise<MaritimCard> {
  const fetchedAt = new Date().toISOString();
  const client = createServerClient();
  if (!client) return unavailableMaritimCard(fetchedAt);

  const status = await readMaritimeWarningStatus();
  if (!status) return unavailableMaritimCard(fetchedAt);
  if (!status.ok) return unavailableMaritimCard(status.fetched_at ?? fetchedAt);

  const { data, error } = await client
    .from("maritime_warning_cache")
    .select("kode, nama, wave_cat, wave_min_m, wave_max_m, valid_from, valid_to, issued, no_surat")
    .neq("external_id", MARITIME_WARNING_STATUS_ID);
  if (error) return unavailableMaritimCard(fetchedAt);

  const waters: ParsedPdgtWater[] = (data ?? [])
    .filter((row) => {
      const kode = row.kode ? String(row.kode) : null;
      return !kode || (ACEH_PERAIRAN_CODES as readonly string[]).includes(kode);
    })
    .map((row) => ({
      nama: String(row.nama ?? row.kode ?? ""),
      wave_cat: String(row.wave_cat ?? ""),
      wave_min_m: typeof row.wave_min_m === "number" ? row.wave_min_m : null,
      wave_max_m: typeof row.wave_max_m === "number" ? row.wave_max_m : null,
      section: row.kode === "M.01" || row.kode === "M.03" ? "indonesia" : "aceh",
      kode: row.kode ? String(row.kode) : null,
    }));

  const source: PeringatanSource = "live";
  const first = data?.[0];
  const card = buildMaritimCardFromWaters(waters, {
    fetchedAt: status.fetched_at ?? fetchedAt,
    source,
    valid_from: first?.valid_from ?? null,
    valid_to: first?.valid_to ?? null,
    issued: first?.issued ?? null,
    no_surat: first?.no_surat ?? null,
  });
  return { ...card, stale: status.stale };
}

async function fetchText(
  url: string,
  accept: string,
  timeoutMs: number,
): Promise<{ ok: boolean; status: number; text: string; contentType: string | null }> {
  const res = await fetch(url, {
    headers: { Accept: accept, "User-Agent": UA },
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  const text = await res.text();
  return { ok: res.ok, status: res.status, text, contentType: res.headers.get("content-type") };
}

/**
 * JSON peringatan dataweb BMKG (sumber yang dibaca halaman www). Mengembalikan
 * null dengan catatan alasan bila tidak terbaca, supaya halaman www dicoba.
 */
async function tryWarningsJson(catatan: string[]): Promise<ParsedPdgt | null> {
  try {
    const res = await fetchText(BMKG_WARNINGS_JSON_URL, "application/json", 10_000);
    if (!res.ok) {
      catatan.push(`dataweb ${res.status}`);
      return null;
    }
    const regions = regionsFromWarningsJson(JSON.parse(res.text) as unknown);
    if (!regions) {
      catatan.push(`dataweb format tidak dikenali (${ringkasHalaman(res)})`);
      return null;
    }
    return parsedPdgtFromRegions(regions);
  } catch (err) {
    catatan.push(`dataweb ${err instanceof Error ? err.message : "gagal"}`);
    return null;
  }
}

/** Halaman www: payload Nuxt dulu, lalu buletin teks lama. */
async function tryPdgtPage(catatan: string[]): Promise<ParsedPdgt> {
  const page = await fetchText(PDGT_NASIONAL_URL, "text/html,text/markdown;q=0.9", 15_000);
  if (!page.ok || !page.text.trim()) {
    throw new Error(`PDGT ${page.status} (${ringkasHalaman(page)}; ${catatan.join("; ")})`);
  }
  const regions = regionsFromNuxtPayload(parseNuxtData(page.text));
  if (regions) return parsedPdgtFromRegions(regions);
  const parsed = parsePdgtBulletin(page.text);
  // Halaman tanpa perairan, masa berlaku, maupun nomor surat bukan buletin
  // (misalnya tantangan Cloudflare dengan status 200). Jangan hapus peringatan lama.
  if (parsed.waters.length === 0 && !parsed.valid_from && !parsed.no_surat) {
    throw new Error(
      `PDGT tidak terbaca: halaman bukan buletin (${ringkasHalaman(page)}; ${catatan.join("; ")})`,
    );
  }
  return parsed;
}

export async function refreshMaritimeWarnings(): Promise<MaritimeWarningRefresh> {
  const client = createServiceClient();
  const now = new Date();
  const fetchedAt = now.toISOString();
  const expiresAt = maritimeExpiresAt(now.getTime());

  const writeStatus = async (ok: boolean, source: string, count: number, error?: string) => {
    if (!client) return;
    await client.from("maritime_warning_cache").upsert({
      external_id: MARITIME_WARNING_STATUS_ID,
      kode: null,
      nama: "",
      wave_cat: ok ? "ok" : "failed",
      wave_min_m: null,
      wave_max_m: null,
      valid_from: null,
      valid_to: null,
      issued: null,
      no_surat: null,
      sinoptik: null,
      source_url: source,
      payload: { ok, source_url: source, count, error: error ?? null } as unknown as Json,
      fetched_at: fetchedAt,
      expires_at: expiresAt,
    });
  };

  try {
    const catatan: string[] = [];
    let parsed = await tryWarningsJson(catatan);
    let source = BMKG_WARNINGS_JSON_URL;
    if (!parsed) {
      parsed = await tryPdgtPage(catatan);
      source = PDGT_NASIONAL_URL;
    }

    const waters = filterAcehBulletinWaters(parsed);
    if (!client) {
      return { ok: true, source, count: waters.length, error: "no-service-role" };
    }

    const hapus = await client.from("maritime_warning_cache").delete().neq("external_id", MARITIME_WARNING_STATUS_ID);
    if (hapus.error) throw new Error(`hapus cache: ${hapus.error.message}`);

    if (waters.length > 0) {
      const simpan = await client.from("maritime_warning_cache").upsert(
        waters.map((water) => ({
          external_id: waterExternalId(water, parsed),
          kode: water.kode,
          nama: water.nama,
          wave_cat: water.wave_cat,
          wave_min_m: water.wave_min_m,
          wave_max_m: water.wave_max_m,
          valid_from: parsed.valid_from,
          valid_to: parsed.valid_to,
          issued: parsed.issued,
          no_surat: parsed.no_surat,
          sinoptik: parsed.sinoptik,
          source_url: source,
          payload: water as unknown as Json,
          fetched_at: fetchedAt,
          expires_at: expiresAt,
        })),
      );
      if (simpan.error) throw new Error(`simpan cache: ${simpan.error.message}`);
    }

    await writeStatus(true, source, waters.length);
    return { ok: true, source, count: waters.length };
  } catch (err) {
    const message = err instanceof Error ? err.message : "warning-refresh-failed";
    console.error("[maritime-warning]", err);
    await writeStatus(false, PDGT_NASIONAL_URL, 0, message);
    return { ok: false, source: PDGT_NASIONAL_URL, count: 0, error: message };
  }
}
