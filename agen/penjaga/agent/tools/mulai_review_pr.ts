import { defineTool } from "eve/tools";
import { z } from "zod";

import { headPr, setelStatusReview } from "../lib/review";

export default defineTool({
  description:
    "Tandai bahwa review penjaga sedang berjalan: memasang status commit `penjaga-sik/review` = pending pada head PR. Panggil di awal setiap review PR.",
  inputSchema: z.object({ nomor: z.number().int().positive() }),
  label: { start: ({ nomor }) => `Mulai review PR #${nomor}` },
  async execute({ nomor }) {
    const pr = await headPr(nomor);
    if (pr.state !== "open") return { dilewati: true, alasan: `PR berstatus ${pr.state}` };
    await setelStatusReview(pr.sha, "pending", "Penjaga SIK Aceh sedang meninjau PR ini", pr.url);
    return { nomor, head: pr.sha, status: "pending" };
  },
});
