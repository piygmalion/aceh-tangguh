import { defineTool } from "eve/tools";
import { z } from "zod";

import { daftarInsidenTerbuka, kunciDariBadan } from "../lib/insiden";

export default defineTool({
  description: "Daftar issue insiden yang masih terbuka (label `insiden` + `penjaga`) beserta kunci data yang dipegang masing-masing.",
  inputSchema: z.object({}),
  label: { start: () => "Baca insiden terbuka" },
  async execute() {
    const issues = await daftarInsidenTerbuka();
    return issues.map((issue) => ({
      nomor: issue.number,
      judul: issue.title,
      url: issue.html_url,
      label: issue.labels,
      kunci: kunciDariBadan(issue.body),
    }));
  },
});
