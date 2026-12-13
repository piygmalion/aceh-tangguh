import { defineTool } from "eve/tools";
import { z } from "zod";

import { githubRequest, jalurRepo } from "../lib/github-api";
import { WORKFLOW_REFRESH } from "../lib/konfigurasi";

type Run = {
  id: number;
  event: string;
  status: string | null;
  conclusion: string | null;
  created_at: string;
  updated_at: string;
  html_url: string;
  head_sha: string;
  head_branch: string | null;
};

type Job = {
  name: string;
  conclusion: string | null;
  html_url: string | null;
  steps?: { name: string; conclusion: string | null; number: number }[];
};

export default defineTool({
  description:
    "Baca riwayat run GitHub Actions untuk satu workflow penyegar data atau CI (hanya-baca). Untuk run terakhir yang gagal, sertakan job dan langkah yang gagal. Tidak bisa memicu atau menjalankan ulang workflow.",
  inputSchema: z.object({
    workflow: z.enum(WORKFLOW_REFRESH),
    jumlah: z.number().int().min(1).max(20).default(8),
  }),
  label: { start: ({ workflow }) => `Baca riwayat ${workflow}` },
  async execute({ workflow, jumlah }) {
    const data = await githubRequest<{ workflow_runs: Run[] }>(
      "GET",
      jalurRepo(`/actions/workflows/${workflow}/runs?branch=main&per_page=${jumlah}`),
    );
    const runs = data.workflow_runs.map((run) => ({
      id: run.id,
      event: run.event,
      status: run.status,
      conclusion: run.conclusion,
      dibuat: run.created_at,
      url: run.html_url,
      sha: run.head_sha.slice(0, 7),
    }));
    const gagal = data.workflow_runs.find((run) => run.conclusion === "failure");
    let rincianGagal: unknown = null;
    if (gagal) {
      const jobs = await githubRequest<{ jobs: Job[] }>("GET", jalurRepo(`/actions/runs/${gagal.id}/jobs`));
      rincianGagal = {
        run: gagal.id,
        url: gagal.html_url,
        job_gagal: jobs.jobs
          .filter((job) => job.conclusion === "failure")
          .map((job) => ({
            nama: job.name,
            url: job.html_url,
            langkah_gagal: (job.steps ?? []).filter((s) => s.conclusion === "failure").map((s) => s.name),
          })),
      };
    }
    return { workflow, runs, run_gagal_terakhir: rincianGagal };
  },
});
