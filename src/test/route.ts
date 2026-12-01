// Harness tes route API. Mengganti klien Supabase (sesi pengguna dan service
// role) dengan supabase-palsu, lalu memanggil handler route asli. Logika auth
// di src/lib/auth/admin.ts tetap berjalan, jadi 401/403 diuji apa adanya.
//
// Pakai: impor modul ini PALING ATAS di berkas tes (ia memasang mock.module),
// lalu impor route lewat `await import(...)` di dalam tes.
// Jalankan dengan --experimental-test-module-mocks (sudah ada di npm test).

import { mock } from "node:test";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { NextRequest } from "next/server";
import kunciUtama from "./kunci-utama.json";
import skemaKolom from "./skema-kolom.json";
import { supabasePalsu, type Db, type OpsiPalsu, type PenggunaUji, type SupabasePalsu } from "./supabase-palsu";

const akar = path.resolve(__dirname, "../..");
export const urlModul = (p: string) => pathToFileURL(path.join(akar, p)).href;

type Profil = {
  role: string;
  kode_kabupaten?: string | null;
  kabupaten?: string | null;
  kode_desa_kelurahan?: string | null;
  desa?: string | null;
};

/** Persona staf, sama dengan supabase/tests/db.mjs. */
export const PERSONA: Record<string, { id: string; profil: Profil | null }> = {
  warga: { id: "00000000-0000-4000-8000-000000000010", profil: null },
  super_admin: { id: "00000000-0000-4000-8000-000000000001", profil: { role: "super_admin" } },
  admin_provinsi: { id: "00000000-0000-4000-8000-000000000002", profil: { role: "admin_provinsi" } },
  kab_besar: {
    id: "00000000-0000-4000-8000-000000000003",
    profil: { role: "admin_kabkota", kode_kabupaten: "1106", kabupaten: "Aceh Besar" },
  },
  kab_selatan: {
    id: "00000000-0000-4000-8000-000000000004",
    profil: { role: "admin_kabkota", kode_kabupaten: "1101", kabupaten: "Aceh Selatan" },
  },
  admin_desa: {
    id: "00000000-0000-4000-8000-000000000005",
    profil: { role: "admin_desa", kode_kabupaten: "1106", kabupaten: "Aceh Besar", kode_desa_kelurahan: "1106012001" },
  },
  penilai_pkd: { id: "00000000-0000-4000-8000-000000000006", profil: { role: "penilai_pkd" } },
  admin_rr: { id: "00000000-0000-4000-8000-000000000007", profil: { role: "admin_rr" } },
};

type Keadaan = {
  db: Db;
  opsi: OpsiPalsu;
  pengguna: PenggunaUji;
  /** null = env Supabase tidak ada (createServiceClient mengembalikan null). */
  adaService: boolean;
  klien: SupabasePalsu;
};

function klienBaru(k: Omit<Keadaan, "klien">): SupabasePalsu {
  return supabasePalsu(k.db, { skema: skemaKolom as Record<string, string[]>, kunciUtama: kunciUtama as Record<string, string[]>, ...k.opsi }, () => k.pengguna);
}

export const keadaan: Keadaan = (() => {
  const dasar = { db: {} as Db, opsi: {} as OpsiPalsu, pengguna: null as PenggunaUji, adaService: true };
  return { ...dasar, klien: klienBaru(dasar) };
})();

/**
 * Menyiapkan dunia untuk satu tes: isi tabel, opsi palsu, dan siapa yang login.
 * `sebagai` = nama persona, "anon", atau undefined (anon).
 */
export function siapkan(o: { db?: Db; opsi?: OpsiPalsu; sebagai?: keyof typeof PERSONA | "anon"; adaService?: boolean } = {}) {
  keadaan.db = structuredClone(o.db ?? {});
  keadaan.opsi = o.opsi ?? {};
  keadaan.adaService = o.adaService ?? true;
  keadaan.pengguna = null;
  if (o.sebagai && o.sebagai !== "anon") {
    const p = PERSONA[o.sebagai];
    keadaan.pengguna = { id: p.id, email: `${o.sebagai}@uji.invalid` };
    if (p.profil) {
      keadaan.db.admin_profiles ??= [];
      keadaan.db.admin_profiles.push({ user_id: p.id, display_name: o.sebagai, created_at: "2026-01-01T00:00:00Z", ...p.profil });
    }
  }
  keadaan.klien = klienBaru(keadaan);
  return keadaan;
}

mock.module(urlModul("src/lib/supabase/ssr.ts"), {
  namedExports: { createAuthServerClient: () => keadaan.klien },
});
mock.module(urlModul("src/lib/supabase/server.ts"), {
  namedExports: {
    createServerClient: () => keadaan.klien,
    createServerClientOrThrow: () => keadaan.klien,
    createServiceClient: () => (keadaan.adaService ? keadaan.klien : null),
  },
});

/** Membuat NextRequest. `asing: true` menambahkan Origin dari situs lain. */
export function permintaan(
  url: string,
  o: { method?: string; body?: unknown; headers?: Record<string, string>; asing?: boolean } = {},
): NextRequest {
  const headers: Record<string, string> = { host: "aceh.uji", ...(o.headers ?? {}) };
  if (o.body !== undefined && !headers["content-type"]) headers["content-type"] = "application/json";
  if (o.asing) headers.origin = "https://penyerang.invalid";
  return new NextRequest(`https://aceh.uji${url}`, {
    method: o.method ?? (o.body === undefined ? "GET" : "POST"),
    headers,
    body: o.body === undefined ? undefined : typeof o.body === "string" ? o.body : JSON.stringify(o.body),
  });
}

/** Status + JSON respons (JSON null bila bukan JSON). */
export async function baca(res: Response): Promise<{ status: number; json: Record<string, unknown> | null }> {
  const teks = await res.text();
  try {
    return { status: res.status, json: JSON.parse(teks) };
  } catch {
    return { status: res.status, json: null };
  }
}

/** Jenis operasi yang tercatat klien palsu, misalnya "auth.admin.deleteUser". */
export const operasi = () => keadaan.klien.panggilan.map((p) => p.jenis);
