import { defineSchedule } from "eve/schedules";

import github from "../channels/github";
import { ambilSnapshot } from "../lib/ambil-snapshot";
import { nilaiSnapshot } from "../lib/evaluasi";
import { sinkronkanInsiden } from "../lib/insiden";
import { repoTarget } from "../lib/konfigurasi";

/**
 * Pemeriksaan kesegaran tiap 15 menit. Penilaian dan pengelolaan issue
 * berjalan di kode, tanpa model, jadi putaran yang sehat tidak memakan token.
 * Model baru dipanggil saat insiden baru dibuka: agen menyelidiki dan menulis
 * laporan investigasi sebagai komentar di issue itu.
 */
export default defineSchedule({
  cron: "*/15 * * * *",
  async run({ to, waitUntil, appAuth }) {
    waitUntil(
      (async () => {
        const snapshot = await ambilSnapshot();
        const { temuan, segar } = nilaiSnapshot(snapshot);
        const hasil = await sinkronkanInsiden(temuan);
        console.info(
          "[penjaga] pemeriksaan selesai",
          JSON.stringify({
            temuan: temuan.map((t) => `${t.kunci}:${t.tingkat}`),
            segar: segar.length,
            dibuka: hasil.dibuka.map((i) => i.number),
            ditutup: hasil.ditutup,
            dieskalasi: hasil.dieskalasi,
          }),
        );
        const { owner, repo } = repoTarget();
        for (const issue of hasil.dibuka) {
          await to(github, { owner, repo, issueNumber: issue.number }).send(
            [
              `Insiden baru #${issue.number} baru saja dibuka oleh pemeriksaan terjadwal: "${issue.title}".`,
              "Muat skill `laporan-insiden`, selidiki penyebabnya dengan alat yang tersedia, lalu tulis laporan investigasi dalam Bahasa Indonesia sebagai balasanmu.",
              "Jangan menjalankan ulang workflow, menulis basis data, atau mengubah kode. Sarankan langkah, beri tautan, dan sebut siapa yang perlu bertindak.",
            ].join("\n"),
            { auth: appAuth, idempotencyKey: `insiden-${issue.number}` },
          );
        }
      })(),
    );
  },
});
