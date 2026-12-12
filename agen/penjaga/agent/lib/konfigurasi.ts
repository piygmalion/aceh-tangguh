/**
 * Konfigurasi Penjaga SIK Aceh. Semua nilai bisa diganti lewat env.
 * Tidak ada secret di berkas ini: hanya nama env dan nilai publik.
 */

function env(nama: string): string | undefined {
  const nilai = process.env[nama]?.trim();
  return nilai ? nilai : undefined;
}

/** Repositori yang dijaga, bentuk `pemilik/nama`. */
export function repoTarget(): { owner: string; repo: string } {
  const [owner, repo] = (env("PENJAGA_REPO") ?? "piygmalion/aceh-tangguh").split("/");
  if (!owner || !repo) throw new Error("PENJAGA_REPO harus berbentuk pemilik/nama");
  return { owner, repo };
}

/** Origin aplikasi produksi yang dipantau. */
export function originSitus(): string {
  return (env("PENJAGA_SITE_ORIGIN") ?? "https://aceh-tangguh.vercel.app").replace(/\/+$/, "");
}

/**
 * Supabase dibaca dengan kunci anon/publishable, sama seperti peramban.
 * Tabel yang dibaca semuanya punya kebijakan SELECT untuk anon.
 */
export function supabasePublik(): { url: string; anonKey: string } | null {
  const url = env("NEXT_PUBLIC_SUPABASE_URL") ?? env("SUPABASE_URL");
  const anonKey = env("NEXT_PUBLIC_SUPABASE_ANON_KEY") ?? env("SUPABASE_ANON_KEY");
  if (!url || !anonKey) return null;
  return { url: url.replace(/\/+$/, ""), anonKey };
}

/** Nama konektor Vercel Connect untuk GitHub App penjaga. */
export function konektorGitHub(): string {
  return env("PENJAGA_GITHUB_CONNECTOR") ?? "github/penjaga-sik";
}

/** Token yang ditulis di komentar untuk memanggil agen, tanpa `@`. */
export function namaBot(): string {
  return env("PENJAGA_BOT_NAME") ?? "penjaga-sik";
}

export const LABEL_INSIDEN = "insiden" as const;
export const LABEL_PENJAGA = "penjaga" as const;
export const LABEL_PERLU_PERUBAHAN = "penjaga:perlu-perubahan" as const;
export const KONTEKS_STATUS_REVIEW = "penjaga-sik/review" as const;

/** Endpoint publik yang wajib menjawab 2xx. */
export const ENDPOINT_DIPANTAU = ["/id", "/api/peringatan-dini"] as const;

/** Workflow yang menyegarkan data. Hanya dibaca, tidak pernah dipicu agen. */
export const WORKFLOW_REFRESH = [
  "overlay-live-refresh.yml",
  "weather-refresh.yml",
  "dibi-refresh.yml",
  "sipongi-refresh.yml",
  "daily-brief.yml",
  "ci.yml",
] as const;

/**
 * Host yang boleh diperiksa `cek_url` dari server agen. Daftar ini sengaja
 * tertutup supaya agen tidak menjadi proksi ke alamat sembarang.
 */
export const HOST_BOLEH_DICEK = [
  "aceh-tangguh.vercel.app",
  "data.bmkg.go.id",
  "api.bmkg.go.id",
  "www.bmkg.go.id",
  "dataweb.bmkg.go.id",
  "maritim.bmkg.go.id",
  "magma.esdm.go.id",
  "vsi.esdm.go.id",
  "sipongi.gakkum.kehutanan.go.id",
  "opsroom.sipongidata.my.id",
  "tatonas.co.id",
  "dibi.bnpb.go.id",
  "inarisk.bnpb.go.id",
  "firms.modaps.eosdis.nasa.gov",
  "api.open-meteo.com",
  "raw.githubusercontent.com",
] as const;
