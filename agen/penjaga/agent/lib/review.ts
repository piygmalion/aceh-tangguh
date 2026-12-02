import { githubRequest, jalurRepo } from "./github-api";
import { KONTEKS_STATUS_REVIEW } from "./konfigurasi";

export type StateStatus = "pending" | "success" | "failure" | "error";

/** Status commit `penjaga-sik/review` pada head PR. Bisa dijadikan wajib di branch protection. */
export async function setelStatusReview(sha: string, state: StateStatus, deskripsi: string, targetUrl?: string): Promise<void> {
  await githubRequest("POST", jalurRepo(`/statuses/${sha}`), {
    state,
    context: KONTEKS_STATUS_REVIEW,
    description: deskripsi.slice(0, 140),
    ...(targetUrl ? { target_url: targetUrl } : {}),
  });
}

export async function headPr(nomor: number): Promise<{ sha: string; url: string; state: string }> {
  const pr = await githubRequest<{ head: { sha: string }; html_url: string; state: string }>("GET", jalurRepo(`/pulls/${nomor}`));
  return { sha: pr.head.sha, url: pr.html_url, state: pr.state };
}
