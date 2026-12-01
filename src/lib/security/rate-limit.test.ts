import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { rateLimit, rateLimitAsync } from "./rate-limit";

const savedEnv = { ...process.env };

function setNodeEnv(value: "development" | "production" | "test") {
  // Test-only override; Node allows assigning NODE_ENV at runtime.
  (process.env as Record<string, string | undefined>).NODE_ENV = value;
}

function restoreEnv() {
  for (const key of Object.keys(process.env)) {
    if (!(key in savedEnv)) delete process.env[key];
  }
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

afterEach(() => {
  restoreEnv();
});

test("rateLimit allows up to the cap then denies", () => {
  const now = 1_700_000_000_000;
  assert.equal(rateLimit("t:a", 2, 60_000, now), true);
  assert.equal(rateLimit("t:a", 2, 60_000, now + 10), true);
  assert.equal(rateLimit("t:a", 2, 60_000, now + 20), false);
  assert.equal(rateLimit("t:a", 2, 60_000, now + 60_000), true);
});

test("rateLimitAsync falls back to in-memory in development", async () => {
  setNodeEnv("development");
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;

  const key = `dev-fallback:${Date.now()}`;
  assert.deepEqual(await rateLimitAsync(key, 2, 60_000), { allowed: true });
  assert.deepEqual(await rateLimitAsync(key, 2, 60_000), { allowed: true });
  assert.deepEqual(await rateLimitAsync(key, 2, 60_000), {
    allowed: false,
    reason: "too_many_requests",
  });
});

test("rateLimitAsync falls back to in-memory in production without Upstash", async () => {
  setNodeEnv("production");
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.RATE_LIMIT_REQUIRE_UPSTASH;

  const key = `prod-fallback:${Date.now()}`;
  assert.deepEqual(await rateLimitAsync(key, 2, 60_000), { allowed: true });
  assert.deepEqual(await rateLimitAsync(key, 2, 60_000), { allowed: true });
  assert.deepEqual(await rateLimitAsync(key, 2, 60_000), {
    allowed: false,
    reason: "too_many_requests",
  });
});

test("rateLimitAsync fail-closes in production when Upstash is required", async () => {
  setNodeEnv("production");
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.RATE_LIMIT_REQUIRE_UPSTASH = "1";

  const outcome = await rateLimitAsync("prod-require-upstash", 8, 3_600_000);
  assert.deepEqual(outcome, { allowed: false, reason: "rate_limit_unconfigured" });
});

test("upstashCredentials accepts Vercel Marketplace KV_REST_API_* names", async () => {
  const { upstashCredentials, isUpstashConfigured } = await import("./rate-limit");
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.KV_REST_API_URL;
  delete process.env.KV_REST_API_TOKEN;
  assert.equal(isUpstashConfigured(), false);
  process.env.KV_REST_API_URL = "https://example.upstash.io";
  process.env.KV_REST_API_TOKEN = "tok";
  assert.deepEqual(upstashCredentials(), { url: "https://example.upstash.io", token: "tok" });
  process.env.UPSTASH_REDIS_REST_URL = "https://manual.upstash.io";
  process.env.UPSTASH_REDIS_REST_TOKEN = "manual";
  assert.deepEqual(upstashCredentials(), { url: "https://manual.upstash.io", token: "manual" });
});

test("rateLimitAsync uses the Postgres limiter when Upstash is unset", async () => {
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.KV_REST_API_URL;
  delete process.env.KV_REST_API_TOKEN;
  const calls: Array<[string, number, number]> = [];
  const db = async (key: string, limit: number, windowSec: number) => {
    calls.push([key, limit, windowSec]);
    return calls.length <= limit;
  };
  const key = `db-shared:${Date.now()}`;
  assert.deepEqual(await rateLimitAsync(key, 1, 3_600_000, { db }), { allowed: true });
  assert.deepEqual(await rateLimitAsync(key, 1, 3_600_000, { db }), {
    allowed: false,
    reason: "too_many_requests",
  });
  assert.deepEqual(calls[0], [key, 1, 3600]);
});

test("rateLimitAsync falls back to in-memory when the Postgres limiter errors", async () => {
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.KV_REST_API_URL;
  delete process.env.KV_REST_API_TOKEN;
  const db = async () => {
    throw new Error("function rate_limit_hit does not exist");
  };
  const key = `db-error:${Date.now()}`;
  assert.deepEqual(await rateLimitAsync(key, 1, 60_000, { db }), { allowed: true });
  assert.deepEqual(await rateLimitAsync(key, 1, 60_000, { db }), {
    allowed: false,
    reason: "too_many_requests",
  });
});

test("dbRateLimitKey never sends the raw IP to the database", async () => {
  const { dbRateLimitKey } = await import("./rate-limit");
  const hashed = dbRateLimitKey("sik-public-pelatihan:203.0.113.9");
  assert.match(hashed, /^rl:[0-9a-f]{64}$/);
  assert.equal(hashed.includes("203.0.113.9"), false);
});
