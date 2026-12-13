import { defineTool } from "eve/tools";
import { z } from "zod";

import { GitHubApiError, githubRequest, jalurRepo } from "../lib/github-api";
import { LABEL_PERLU_PERUBAHAN } from "../lib/konfigurasi";
import { headPr, setelStatusReview } from "../lib/review";

const Temuan = z.object({
  path: z.string().min(1).describe("Path berkas relatif ke akar repo, persis seperti di diff"),
  line: z.number().int().positive().describe("Nomor baris di versi baru (sisi RIGHT) yang ada di diff"),
  tingkat: z.enum(["blokir", "penting", "saran"]),
  pesan: z.string().min(1).describe("Masalah, akibat konkret, dan usulan perbaikan, dalam Bahasa Indonesia"),
});

const IKON = { blokir: "🔴 **Blokir**", penting: "🟠 **Penting**", saran: "🔵 Saran" } as const;
const FOOTER = "\n\n---\n_Review otomatis oleh Penjaga SIK Aceh. Bukan GO merge: keputusan merge tetap di tangan pemilik._";

export default defineTool({
  description:
    "Kirim hasil review PR ke GitHub: satu review berisi ringkasan dan komentar per baris, lalu status commit `penjaga-sik/review` (failure bila ada temuan blokir, success bila tidak). Tidak pernah APPROVE dan tidak pernah merge. Panggil sekali di akhir review. Bila review terkirim, giliranmu selesai: jangan menulis balasan lagi, review itu sendiri adalah jawabannya.",
  inputSchema: z.object({
    nomor: z.number().int().positive(),
    ringkasan: z.string().min(1).describe("Ringkasan review dalam Markdown Bahasa Indonesia: apa yang diubah, risiko, hasil CI, dan kesimpulan"),
    temuan: z.array(Temuan).max(30).default([]),
  }),
  label: { start: ({ nomor }) => `Kirim review PR #${nomor}` },
  async execute({ nomor, ringkasan, temuan }) {
    const pr = await headPr(nomor);
    if (pr.state !== "open") return { dikirim: false, alasan: `PR berstatus ${pr.state}` };

    const blokir = temuan.filter((t) => t.tingkat === "blokir").length;
    const penting = temuan.filter((t) => t.tingkat === "penting").length;
    const mintaUbah = blokir > 0;
    const komentar = temuan.map((t) => ({ path: t.path, line: t.line, side: "RIGHT" as const, body: `${IKON[t.tingkat]}: ${t.pesan}` }));
    const badan = `${ringkasan}${FOOTER}`;
    const event = mintaUbah ? "REQUEST_CHANGES" : "COMMENT";

    let review: { id: number; html_url: string };
    let komentarDiLuarDiff: string[] = [];
    try {
      review = await githubRequest("POST", jalurRepo(`/pulls/${nomor}/reviews`), {
        commit_id: pr.sha,
        event,
        body: badan,
        comments: komentar,
      });
    } catch (error) {
      // 422 biasanya karena satu baris tidak ada di diff. Pindahkan semua temuan ke badan review.
      if (!(error instanceof GitHubApiError && error.status === 422)) throw error;
      komentarDiLuarDiff = temuan.map((t) => `- ${IKON[t.tingkat]} \`${t.path}:${t.line}\`: ${t.pesan}`);
      review = await githubRequest("POST", jalurRepo(`/pulls/${nomor}/reviews`), {
        commit_id: pr.sha,
        event,
        body: `${ringkasan}\n\n### Temuan\n\n${komentarDiLuarDiff.join("\n")}${FOOTER}`,
      });
    }

    const deskripsi = mintaUbah
      ? `${blokir} temuan blokir${penting ? `, ${penting} penting` : ""}`
      : penting
        ? `Tidak ada blokir; ${penting} temuan penting untuk ditimbang`
        : "Tidak ada temuan blokir";
    await setelStatusReview(pr.sha, mintaUbah ? "failure" : "success", deskripsi, review.html_url);

    try {
      if (mintaUbah) {
        await githubRequest("POST", jalurRepo(`/issues/${nomor}/labels`), { labels: [LABEL_PERLU_PERUBAHAN] });
      } else {
        await githubRequest("DELETE", jalurRepo(`/issues/${nomor}/labels/${encodeURIComponent(LABEL_PERLU_PERUBAHAN)}`));
      }
    } catch (error) {
      if (!(error instanceof GitHubApiError && error.status === 404)) throw error;
    }

    return {
      dikirim: true,
      review_url: review.html_url,
      event,
      status: mintaUbah ? "failure" : "success",
      komentar_baris: komentarDiLuarDiff.length ? 0 : komentar.length,
      komentar_dipindah_ke_badan: komentarDiLuarDiff.length,
    };
  },
  endsTurn: (output) => output.dikirim === true,
});
