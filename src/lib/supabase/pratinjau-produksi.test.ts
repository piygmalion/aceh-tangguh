import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { isPreviewOnProductionSupabase } from "./public-env";
import { createServiceClient } from "./server";
import { LaporanConfigError, requireLaporanWriter } from "@/lib/laporan/writer";

const KEYS = ["VERCEL_ENV", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"] as const;
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));

function setEnv(env: Partial<Record<(typeof KEYS)[number], string>>) {
  for (const k of KEYS) {
    if (env[k] === undefined) delete process.env[k];
    else process.env[k] = env[k];
  }
}

afterEach(() => setEnv(saved as Record<string, string>));

describe("pratinjau Vercel tidak menulis ke Supabase produksi", () => {
  const prod = "https://whojoxrbcdyotrpolgav.supabase.co";

  it("menolak klien service role di pratinjau yang menunjuk produksi", () => {
    setEnv({ VERCEL_ENV: "preview", NEXT_PUBLIC_SUPABASE_URL: prod, SUPABASE_SERVICE_ROLE_KEY: "k" });
    assert.equal(isPreviewOnProductionSupabase(), true);
    assert.equal(createServiceClient(), null);
    assert.throws(() => requireLaporanWriter(), LaporanConfigError);
  });

  it("pratinjau tanpa URL di env tetap dianggap produksi (fallback bawaan)", () => {
    setEnv({ VERCEL_ENV: "preview", SUPABASE_SERVICE_ROLE_KEY: "k" });
    assert.equal(createServiceClient(), null);
  });

  it("produksi dan pratinjau ber-Supabase non-produksi tetap boleh menulis", () => {
    setEnv({ VERCEL_ENV: "production", NEXT_PUBLIC_SUPABASE_URL: prod, SUPABASE_SERVICE_ROLE_KEY: "k" });
    assert.notEqual(createServiceClient(), null);
    setEnv({ VERCEL_ENV: "preview", NEXT_PUBLIC_SUPABASE_URL: "https://abcdefgh.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "k" });
    assert.equal(isPreviewOnProductionSupabase(), false);
    assert.notEqual(createServiceClient(), null);
  });
});
