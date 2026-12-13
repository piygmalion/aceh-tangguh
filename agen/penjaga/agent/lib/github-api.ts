import { repoTarget } from "./konfigurasi";
import { kredensialGitHub } from "./kredensial-github";

/**
 * Token instalasi GitHub App dari Vercel Connect. `GITHUB_TOKEN` hanya
 * cadangan untuk pengembangan lokal atau host di luar Vercel.
 */
async function tokenGitHub(): Promise<string> {
  const cadangan = process.env.GITHUB_TOKEN?.trim();
  if (cadangan) return cadangan;
  const sumber = kredensialGitHub.installationToken;
  if (typeof sumber === "function") return await sumber();
  if (typeof sumber === "string" && sumber) return sumber;
  throw new Error("Token GitHub tidak tersedia: pasang konektor Vercel Connect atau GITHUB_TOKEN");
}

export class GitHubApiError extends Error {
  constructor(
    readonly status: number,
    readonly path: string,
    pesan: string,
  ) {
    super(`GitHub ${status} pada ${path}: ${pesan}`);
  }
}

export async function githubRequest<T = unknown>(
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> {
  const token = await tokenGitHub();
  const response = await fetch(`https://api.github.com${path}`, {
    method,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${token}`,
      "x-github-api-version": "2022-11-28",
      "user-agent": "penjaga-sik-aceh",
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    const teks = (await response.text()).slice(0, 300);
    throw new GitHubApiError(response.status, path, teks);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** Awalan `/repos/<pemilik>/<nama>` untuk repositori yang dijaga. */
export function jalurRepo(sisa = ""): string {
  const { owner, repo } = repoTarget();
  return `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}${sisa}`;
}

/** Baca berkas teks di cabang bawaan repositori lewat API contents. */
export async function bacaBerkasRepo(path: string, ref = "main"): Promise<string> {
  const data = await githubRequest<{ content?: string; encoding?: string; download_url?: string | null }>(
    "GET",
    jalurRepo(`/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(ref)}`),
  );
  if (data.encoding === "base64" && typeof data.content === "string" && data.content.length > 0) {
    return Buffer.from(data.content, "base64").toString("utf8");
  }
  // Berkas di atas 1 MB tidak membawa isi; ambil lewat download_url.
  if (data.download_url) {
    const response = await fetch(data.download_url, { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new GitHubApiError(response.status, path, "download_url gagal");
    return await response.text();
  }
  throw new GitHubApiError(500, path, "isi berkas kosong");
}
