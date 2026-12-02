import { defaultGitHubAuth, githubChannel, type GitHubInboundContext } from "eve/channels/github";

import { kredensialGitHub } from "../lib/kredensial-github";
import { LABEL_PERLU_PERUBAHAN, namaBot, repoTarget } from "../lib/konfigurasi";

/** Hanya orang yang memang bekerja di repo ini yang boleh memanggil agen. */
const ASOSIASI_TEPERCAYA = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);

function repoDijaga(ctx: GitHubInboundContext): boolean {
  const { owner, repo } = repoTarget();
  return ctx.repository.fullName.toLowerCase() === `${owner}/${repo}`.toLowerCase();
}

function teks(nilai: unknown): string | null {
  return typeof nilai === "string" ? nilai : null;
}

function objek(nilai: unknown): Record<string, unknown> {
  return typeof nilai === "object" && nilai !== null ? (nilai as Record<string, unknown>) : {};
}

/** Aksi PR yang berarti "siap ditinjau sebelum merge". */
const AKSI_REVIEW = new Set(["opened", "reopened", "ready_for_review"]);

export default githubChannel({
  botName: namaBot(),
  credentials: kredensialGitHub,
  turnPolicy: "queue",
  pullRequestContext: {
    excludedFiles: ["public/fixtures/**", "public/tiles/**", "**/*.pmtiles", "**/package-lock.json", "bun.lock"],
  },

  // Komentar `@penjaga-sik ...` dari pemilik/kolaborator: tanya jawab, review ulang, atau tindak lanjut insiden.
  onComment(ctx, comment) {
    if (!repoDijaga(ctx)) return null;
    const asosiasi = teks(objek(comment.raw).author_association);
    if (!asosiasi || !ASOSIASI_TEPERCAYA.has(asosiasi)) return null;
    if (!comment.body.toLowerCase().includes(`@${namaBot().toLowerCase()}`)) return null;
    return { auth: defaultGitHubAuth(ctx) };
  },

  // Review otomatis saat PR dibuka (bukan draf) atau ditandai siap ditinjau,
  // dan review ulang saat ada commit baru pada PR yang sebelumnya diminta berubah.
  onPullRequest(ctx, pr) {
    if (!repoDijaga(ctx)) return null;
    const data = objek(objek(pr.raw).pull_request);
    if (data.draft === true) return null;
    const label = Array.isArray(data.labels) ? data.labels.map((l) => teks(objek(l).name)) : [];
    const reviewUlang = pr.action === "synchronize" && label.includes(LABEL_PERLU_PERUBAHAN);
    if (!AKSI_REVIEW.has(pr.action) && !reviewUlang) return null;
    const asosiasi = teks(data.author_association);
    const penulis = teks(objek(data.user).login) ?? "?";
    const tepercaya = (asosiasi && ASOSIASI_TEPERCAYA.has(asosiasi)) || penulis.endsWith("[bot]");
    if (!tepercaya) return null; // PR orang luar menunggu pemilik memanggil @penjaga-sik secara manual
    return {
      auth: defaultGitHubAuth(ctx),
      title: `Review PR #${pr.pullRequestNumber}`,
      context: [
        reviewUlang
          ? `PR #${pr.pullRequestNumber} oleh ${penulis} mendapat commit baru (head ${pr.headSha ?? "?"}) setelah review sebelumnya meminta perubahan. Periksa apakah temuan lama sudah ditangani.`
          : `PR #${pr.pullRequestNumber} oleh ${penulis} baru ${pr.action === "ready_for_review" ? "ditandai siap ditinjau" : "dibuka"} (head ${pr.headSha ?? "?"}).`,
        "Muat skill `review-pr` dan jalankan review penuh sebelum PR ini di-merge. Akhiri dengan `kirim_review_pr`.",
      ],
    };
  },
});
