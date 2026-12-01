import { createHash } from "node:crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { createServiceClient } from "@/lib/supabase/server";

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MAX_KEYS = 10_000;

/** Cached Upstash limiters keyed by `${limit}:${windowMs}`. */
const upstashLimiters = new Map<string, Ratelimit>();

function prune(now: number) {
  if (buckets.size < MAX_KEYS) return;
  for (const [key, bucket] of Array.from(buckets.entries())) {
    if (now >= bucket.resetAt) buckets.delete(key);
  }
  if (buckets.size >= MAX_KEYS) {
    const first = Array.from(buckets.keys())[0];
    if (first) buckets.delete(first);
  }
}

/** In-memory limiter (per instance). Returns true when the request is allowed. */
export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  prune(now);
  const existing = buckets.get(key);
  if (!existing || now >= existing.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= limit) return false;
  existing.count += 1;
  return true;
}

/**
 * Kredensial Upstash. Integrasi Vercel Marketplace mengisi KV_REST_API_URL/TOKEN;
 * pemasangan manual memakai UPSTASH_REDIS_REST_URL/TOKEN. Keduanya diterima.
 */
export function upstashCredentials(): { url: string; token: string } | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL?.trim() || process.env.KV_REST_API_URL?.trim() || "";
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() || process.env.KV_REST_API_TOKEN?.trim() || "";
  return url && token ? { url, token } : null;
}

export function isUpstashConfigured(): boolean {
  return upstashCredentials() !== null;
}

function upstashLimiter(limit: number, windowMs: number): Ratelimit {
  const cacheKey = `${limit}:${windowMs}`;
  const cached = upstashLimiters.get(cacheKey);
  if (cached) return cached;

  const windowSec = Math.max(1, Math.ceil(windowMs / 1000));
  const creds = upstashCredentials();
  if (!creds) throw new Error("Upstash credentials missing");
  const limiter = new Ratelimit({
    redis: new Redis({ url: creds.url, token: creds.token }),
    limiter: Ratelimit.slidingWindow(limit, `${windowSec} s`),
    prefix: "aceh-tangguh",
    analytics: false,
  });
  upstashLimiters.set(cacheKey, limiter);
  return limiter;
}

/** Penghitung terdistribusi di Postgres (public.rate_limit_hit). true = masih dalam batas. */
export type DbRateLimiter = (key: string, limit: number, windowSec: number) => Promise<boolean>;

/** Kunci dikirim ke database sebagai hash, jadi IP mentah tidak tersimpan. */
export function dbRateLimitKey(key: string): string {
  return `rl:${createHash("sha256").update(key).digest("hex")}`;
}

function defaultDbLimiter(): DbRateLimiter | null {
  const client = createServiceClient();
  if (!client) return null;
  type RpcClient = {
    rpc(
      fn: "rate_limit_hit",
      args: { p_key: string; p_limit: number; p_window_seconds: number }
    ): PromiseLike<{ data: unknown; error: { message: string } | null }>;
  };
  return async (key, limit, windowSec) => {
    const { data, error } = await (client as unknown as RpcClient).rpc("rate_limit_hit", {
      p_key: dbRateLimitKey(key),
      p_limit: limit,
      p_window_seconds: windowSec,
    });
    if (error) throw new Error(error.message);
    return data === true;
  };
}

export type RateLimitOutcome =
  | { allowed: true }
  | { allowed: false; reason: "too_many_requests" }
  | { allowed: false; reason: "rate_limit_unconfigured" };

/**
 * Distributed rate limit: Upstash Redis bila dipasang, lalu penghitung Postgres
 * (public.rate_limit_hit lewat service role), lalu memori per instance sebagai jalan terakhir.
 * RATE_LIMIT_REQUIRE_UPSTASH=1 di produksi menolak permintaan bila keduanya tidak tersedia.
 */
export async function rateLimitAsync(
  key: string,
  limit: number,
  windowMs: number,
  deps: { db?: DbRateLimiter | null } = {}
): Promise<RateLimitOutcome> {
  if (isUpstashConfigured()) {
    try {
      const result = await upstashLimiter(limit, windowMs).limit(key);
      return result.success
        ? { allowed: true }
        : { allowed: false, reason: "too_many_requests" };
    } catch (err) {
      console.error("[rate-limit] Upstash error — denying request:", err);
      return { allowed: false, reason: "too_many_requests" };
    }
  }

  // Tanpa Upstash: penghitung Postgres (berlaku lintas instance) bila service role tersedia.
  const db = deps.db === undefined ? defaultDbLimiter() : deps.db;
  if (db) {
    try {
      const ok = await db(key, limit, Math.max(1, Math.ceil(windowMs / 1000)));
      return ok ? { allowed: true } : { allowed: false, reason: "too_many_requests" };
    } catch (err) {
      console.error("[rate-limit] Postgres limiter error — falling back to in-memory:", err);
    }
  }

  const requireUpstash =
    process.env.NODE_ENV === "production" && process.env.RATE_LIMIT_REQUIRE_UPSTASH === "1";
  if (requireUpstash) {
    console.error(
      "[rate-limit] UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required when RATE_LIMIT_REQUIRE_UPSTASH=1"
    );
    return { allowed: false, reason: "rate_limit_unconfigured" };
  }

  if (process.env.NODE_ENV === "production") {
    console.warn(
      "[rate-limit] Upstash and Postgres limiter unavailable — using in-memory limiter (per instance)."
    );
  }

  return rateLimit(key, limit, windowMs)
    ? { allowed: true }
    : { allowed: false, reason: "too_many_requests" };
}

const POLA_IP = /^[0-9a-fA-F:.]{2,45}$/;

function ipValid(raw: string | null | undefined): string | null {
  const v = raw?.split(",")[0]?.trim();
  return v && POLA_IP.test(v) ? v : null;
}

/**
 * IP klien untuk kunci rate limit. Urutan: header yang ditulis Vercel sendiri
 * (x-vercel-forwarded-for, x-real-ip), baru x-forwarded-for. Nilai yang bukan
 * bentuk IP ditolak, supaya klien tidak bisa memilih kunci seperti "global".
 */
export function clientIp(headers: Headers): string {
  return (
    ipValid(headers.get("x-vercel-forwarded-for")) ??
    ipValid(headers.get("x-real-ip")) ??
    ipValid(headers.get("x-forwarded-for")) ??
    "unknown"
  );
}

export const HOUR_MS = 60 * 60 * 1000;
