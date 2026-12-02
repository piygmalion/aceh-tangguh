import { defineTool } from "eve/tools";
import { z } from "zod";

import { ambilSnapshot } from "../lib/ambil-snapshot";
import { nilaiSnapshot } from "../lib/evaluasi";

export default defineTool({
  description:
    "Periksa kesegaran seluruh data SIK Aceh sekarang: ledger lima overlay hidup (BMKG, MAGMA, SiPongi, Tatonas), cache cuaca BMKG, cache prakiraan maritim, Daily Brief hari ini, fixture DIBI dan SiPongi, serta endpoint publik. Hanya-baca. Mengembalikan daftar temuan (basi/gagal) dan kunci yang segar.",
  inputSchema: z.object({}),
  label: { start: () => "Periksa kesegaran data" },
  async execute() {
    const snapshot = await ambilSnapshot();
    const hasil = nilaiSnapshot(snapshot);
    return {
      diperiksa_pada: new Date(snapshot.nowMs).toISOString(),
      jumlah_temuan: hasil.temuan.length,
      temuan: hasil.temuan,
      segar: hasil.segar,
    };
  },
});
