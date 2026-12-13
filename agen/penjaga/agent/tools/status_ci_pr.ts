import { defineTool } from "eve/tools";
import { z } from "zod";

import { githubRequest, jalurRepo } from "../lib/github-api";

type Pr = {
  number: number;
  title: string;
  state: string;
  draft: boolean;
  merged: boolean;
  mergeable_state?: string;
  head: { sha: string; ref: string };
  base: { ref: string };
  user: { login: string };
  changed_files: number;
  additions: number;
  deletions: number;
  html_url: string;
};

export default defineTool({
  description:
    "Ringkasan PR dan hasil semua check CI pada commit head-nya (nama, status, kesimpulan), plus status commit seperti Vercel dan Supabase Preview. Hanya-baca.",
  inputSchema: z.object({ nomor: z.number().int().positive() }),
  label: { start: ({ nomor }) => `Baca status CI PR #${nomor}` },
  async execute({ nomor }) {
    const pr = await githubRequest<Pr>("GET", jalurRepo(`/pulls/${nomor}`));
    const [checks, statuses] = await Promise.all([
      githubRequest<{ check_runs: { name: string; status: string; conclusion: string | null; html_url: string | null; app?: { slug?: string } }[] }>(
        "GET",
        jalurRepo(`/commits/${pr.head.sha}/check-runs?per_page=100`),
      ),
      githubRequest<{ state: string; statuses: { context: string; state: string; description: string | null; target_url: string | null }[] }>(
        "GET",
        jalurRepo(`/commits/${pr.head.sha}/status`),
      ),
    ]);
    return {
      pr: {
        nomor: pr.number,
        judul: pr.title,
        penulis: pr.user.login,
        state: pr.state,
        draf: pr.draft,
        merged: pr.merged,
        mergeable_state: pr.mergeable_state ?? null,
        head: pr.head.sha,
        cabang: pr.head.ref,
        basis: pr.base.ref,
        berkas_berubah: pr.changed_files,
        tambah: pr.additions,
        hapus: pr.deletions,
        url: pr.html_url,
      },
      check_runs: checks.check_runs.map((c) => ({
        nama: c.name,
        app: c.app?.slug ?? null,
        status: c.status,
        kesimpulan: c.conclusion,
        url: c.html_url,
      })),
      status_commit: statuses.statuses.map((s) => ({
        konteks: s.context,
        state: s.state,
        deskripsi: s.description,
      })),
    };
  },
});
