/**
 * Prakiraan maritim BMKG dari halaman publik www.bmkg.go.id/cuaca/maritim.
 *
 * Sejak 11 Nov 2026 seluruh host maritim.bmkg.go.id (termasuk marine2026-data/*.json)
 * menjawab 403 `cf-mitigated: challenge` untuk permintaan dari server (IP Vercel/AWS),
 * apa pun User-Agent-nya. Halaman publik www.bmkg.go.id tidak ditantang dan merender
 * data prakiraan yang sama (issued, per jam, wave_cat, wave_height, angin) di payload
 * Nuxt (`<script id="__NUXT_DATA__">`). Modul ini membaca payload itu dan mengubahnya
 * ke bentuk `MaritimeForecast` yang sudah dipakai cache dan UI.
 */
import type { MaritimeForecast, MaritimeHourSlot, MaritimeJenis } from "@/lib/maritime";

export const BMKG_WWW_MARITIM_BASE = "https://www.bmkg.go.id/cuaca/maritim";

const KODE_PATTERN = /^[A-Z0-9.]{2,16}$/;

export function wwwMaritimeUrl(jenis: MaritimeJenis, kode: string): string {
  const clean = kode.trim().toUpperCase();
  if (!KODE_PATTERN.test(clean)) throw new Error(`kode maritim tidak valid: ${kode}`);
  return jenis === "pelabuhan"
    ? `${BMKG_WWW_MARITIM_BASE}/pelabuhan/${clean}`
    : `${BMKG_WWW_MARITIM_BASE}/${clean}`;
}

const NUXT_DATA_RE = /<script[^>]*\bid="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/;

/** Tag tipe devalue/Nuxt yang membungkus satu nilai (indeks) di posisi 1. */
const WRAPPER_TAGS = new Set([
  "Reactive",
  "ShallowReactive",
  "Ref",
  "ShallowRef",
  "EmptyRef",
  "EmptyShallowRef",
  "NuxtError",
  "Object",
]);

/**
 * Hidrasi payload devalue (format `__NUXT_DATA__`): array datar, nilai pertama akar,
 * angka di dalam objek/array adalah indeks ke array itu.
 */
export function parseNuxtData(html: string): unknown {
  const match = html.match(NUXT_DATA_RE);
  if (!match) return null;
  let flat: unknown;
  try {
    flat = JSON.parse(match[1]);
  } catch {
    return null;
  }
  if (!Array.isArray(flat) || flat.length === 0) return null;
  const values = flat as unknown[];
  const memo = new Map<number, unknown>();

  const hydrate = (index: unknown): unknown => {
    if (typeof index !== "number") return index;
    if (index < 0) {
      if (index === -3) return Number.NaN;
      if (index === -4) return Number.POSITIVE_INFINITY;
      if (index === -5) return Number.NEGATIVE_INFINITY;
      if (index === -6) return -0;
      return undefined;
    }
    if (memo.has(index)) return memo.get(index);
    const raw = values[index];
    if (Array.isArray(raw)) {
      if (typeof raw[0] === "string") {
        const tag = raw[0];
        if (tag === "Date") {
          memo.set(index, raw[1]);
          return raw[1];
        }
        if (WRAPPER_TAGS.has(tag)) {
          const inner = tag.startsWith("Empty") ? null : hydrate(raw[1]);
          memo.set(index, inner);
          return inner;
        }
        // Set/Map/RegExp/BigInt dll. tidak dipakai halaman maritim.
        memo.set(index, null);
        return null;
      }
      const out: unknown[] = [];
      memo.set(index, out);
      for (const item of raw) out.push(hydrate(item));
      return out;
    }
    if (raw && typeof raw === "object") {
      const out: Record<string, unknown> = {};
      memo.set(index, out);
      for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
        out[key] = hydrate(value);
      }
      return out;
    }
    memo.set(index, raw);
    return raw;
  };

  return hydrate(0);
}

type WwwSlot = {
  local_datetime?: unknown;
  datetime?: unknown;
  utc_datetime?: unknown;
  [key: string]: unknown;
};

type WwwForecast = {
  code: string;
  name?: unknown;
  issued?: unknown;
  valid_from?: unknown;
  valid_to?: unknown;
  time_zone?: unknown;
  timezone?: unknown;
  forecast: unknown[];
};

function isWwwForecast(value: unknown, kode: string): value is WwwForecast {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.code === "string" &&
    obj.code.toUpperCase() === kode.toUpperCase() &&
    Array.isArray(obj.forecast)
  );
}

/** Cari objek prakiraan untuk `kode` di `data` payload Nuxt (kunci data acak per build). */
export function findWwwForecast(root: unknown, kode: string): WwwForecast | null {
  if (!root || typeof root !== "object") return null;
  const data = (root as Record<string, unknown>).data;
  if (!data || typeof data !== "object") return null;
  for (const value of Object.values(data as Record<string, unknown>)) {
    if (isWwwForecast(value, kode)) return value;
  }
  return null;
}

const TZ_OFFSET_HOURS: Record<string, number> = { WIB: 7, WITA: 8, WIT: 9, UTC: 0 };

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** "2026-12-01T18:00:00" (waktu lokal) → "2026-12-01 11:00 UTC" (format marine2026-data). */
export function localToUtcLabel(local: unknown, tz: string): string | null {
  if (typeof local !== "string") return null;
  const m = local.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (!m) return null;
  const offset = TZ_OFFSET_HOURS[tz.toUpperCase()] ?? 7;
  const ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - offset, +m[5]);
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(
    d.getUTCHours(),
  )}:${pad(d.getUTCMinutes())} UTC`;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function toSlot(raw: unknown, tz: string): MaritimeHourSlot | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as WwwSlot;
  const time =
    localToUtcLabel(s.local_datetime ?? s.datetime, tz) ??
    (typeof s.utc_datetime === "string" ? localToUtcLabel(s.utc_datetime, "UTC") : null);
  if (!time) return null;
  return {
    time,
    weather: asString(s.weather),
    temp_avg: asNumber(s.temp_avg),
    rh_avg: asNumber(s.rh_avg),
    wind_from: asString(s.wind_from),
    wind_speed: asNumber(s.wind_speed),
    wind_gust: asNumber(s.wind_gust),
    visibility: asNumber(s.visibility),
    tides: asNumber(s.tides),
    wave_cat: asString(s.wave_cat),
    wave_height: asNumber(s.wave_height),
    current_to: asString(s.current_to),
    current_speed: asNumber(s.current_speed),
  };
}

/** Ubah objek halaman www ke `MaritimeForecast` (hari 1 + hari 2–4, waktu UTC). */
export function wwwToMaritimeForecast(src: WwwForecast): MaritimeForecast {
  const tz = asString(src.time_zone) ?? asString(src.timezone) ?? "WIB";
  const days = src.forecast.map((day) =>
    (Array.isArray(day) ? day : [day])
      .map((slot) => toSlot(slot, tz))
      .filter((slot): slot is MaritimeHourSlot => slot !== null),
  );
  const day1 = days[0] ?? [];
  const later = days.slice(1).flat();
  const all = [...day1, ...later];
  return {
    code: src.code,
    name: asString(src.name) ?? src.code,
    issued: localToUtcLabel(src.issued, tz) ?? undefined,
    valid_from: localToUtcLabel(src.valid_from, tz) ?? all[0]?.time,
    valid_to: localToUtcLabel(src.valid_to, tz) ?? all[all.length - 1]?.time,
    forecast_day1: day1,
    "forecast_day2-4": later,
  };
}

/** Baca prakiraan dari HTML halaman www; null bila payload/kode tidak ditemukan atau kosong. */
export function parseWwwMaritimePage(html: string, kode: string): MaritimeForecast | null {
  const found = findWwwForecast(parseNuxtData(html), kode);
  if (!found) return null;
  const forecast = wwwToMaritimeForecast(found);
  const slots = (forecast.forecast_day1?.length ?? 0) + (forecast["forecast_day2-4"]?.length ?? 0);
  return slots > 0 ? forecast : null;
}
