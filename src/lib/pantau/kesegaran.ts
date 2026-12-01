/**
 * Ambang kesegaran K3 + D5, mengikuti SRS KNF-KIN-8 (ditetapkan 30 November 2026):
 * overlay hidup <= 30 menit, cache cuaca <= 4 jam (TTL), fixture DIBI dan SiPongi
 * <= 3 hari kerja (Senin-Jumat, WIB).
 * Fungsi ini murni: tidak membuka jaringan, tidak membaca secret, tidak menulis basis data.
 */

export const KESEGARAN_STATUS = "ditetapkan SRS KNF-KIN-8" as const;

export type KesegaranAmbang = {
  weatherFetchedMaxMs: number;
  overlayRefreshMaxMs: number;
  /** Batas umur fixture DIBI/SiPongi dalam hari kerja WIB (Senin-Jumat). */
  fixtureHariKerjaMax: number;
};

export const KESEGARAN_AMBANG: KesegaranAmbang & {
  status: typeof KESEGARAN_STATUS;
} = {
  status: KESEGARAN_STATUS,
  weatherFetchedMaxMs: 4 * 60 * 60 * 1000,
  overlayRefreshMaxMs: 30 * 60 * 1000,
  fixtureHariKerjaMax: 3,
};

export function ambangKesegaran(
  override?: Partial<KesegaranAmbang>,
): KesegaranAmbang & { status: typeof KESEGARAN_STATUS } {
  return {
    ...KESEGARAN_AMBANG,
    ...override,
    status: KESEGARAN_STATUS,
  };
}

export type AlasanKesegaran = {
  basi: boolean;
  alasan: string[];
};

function parsed(iso: string | null): number | null {
  if (!iso) return null;
  const value = Date.parse(iso);
  return Number.isFinite(value) ? value : null;
}

/** Cuaca basi bila expires_at sudah lewat atau fetched_at lebih dari ambang. */
export function weatherForecastBasi(
  row: { expiresAt: string | null; fetchedAt: string | null },
  nowMs: number,
  ambang: KesegaranAmbang = KESEGARAN_AMBANG,
): AlasanKesegaran {
  const alasan: string[] = [];
  const expires = parsed(row.expiresAt);
  const fetched = parsed(row.fetchedAt);
  if (expires == null || fetched == null) alasan.push("stempel-tidak-ada");
  if (expires != null && nowMs > expires) alasan.push("expires-at-lewat");
  if (fetched != null && nowMs - fetched > ambang.weatherFetchedMaxMs) {
    alasan.push("fetched-at-lewat-ambang");
  }
  return { basi: alasan.length > 0, alasan };
}

export type OverlayLapisanSampel = { key: string; ok: boolean };

/**
 * Ledger overlay basi bila refresh terakhir melewati ambang,
 * atau ada lapisan yang tidak ok (termasuk bila HTTP masih 200).
 */
export function overlayLedgerBasi(
  sample: {
    refreshedAt: string | null;
    httpStatus: number | null;
    layers: OverlayLapisanSampel[];
  },
  nowMs: number,
  ambang: KesegaranAmbang = KESEGARAN_AMBANG,
): AlasanKesegaran {
  const alasan: string[] = [];
  const refreshed = parsed(sample.refreshedAt);
  if (refreshed == null) alasan.push("stempel-tidak-ada");
  else if (nowMs - refreshed > ambang.overlayRefreshMaxMs) alasan.push("refresh-lewat-ambang");
  const gagal = sample.layers.filter((layer) => !layer.ok);
  if (gagal.length > 0) {
    alasan.push("lapisan-tidak-ok");
    if (sample.httpStatus != null && sample.httpStatus >= 200 && sample.httpStatus < 300) {
      alasan.push("http-200-lapisan-gagal");
    }
  }
  return { basi: alasan.length > 0, alasan };
}

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const HARI_MS = 24 * 60 * 60 * 1000;

/**
 * Jumlah hari kerja WIB (Senin-Jumat) yang sudah lewat penuh sejak fetchedMs.
 * Hari pengambilan sendiri tidak dihitung. Contoh: diambil Jumat, dibaca Rabu = 2
 * (Senin, Selasa). Libur nasional tidak dihitung khusus.
 */
export function hariKerjaLewat(fetchedMs: number, nowMs: number): number {
  const hariAmbil = Math.floor((fetchedMs + WIB_OFFSET_MS) / HARI_MS);
  const hariIni = Math.floor((nowMs + WIB_OFFSET_MS) / HARI_MS);
  let jumlah = 0;
  for (let hari = hariAmbil + 1; hari < hariIni; hari += 1) {
    // 1970-01-01 adalah Kamis: (hari + 4) % 7 memberi 0 = Minggu.
    const hariMinggu = (hari + 4) % 7;
    if (hariMinggu !== 0 && hariMinggu !== 6) jumlah += 1;
  }
  return jumlah;
}

/** Fixture DIBI atau SiPongi basi bila lebih dari ambang hari kerja sudah lewat penuh. */
export function fixtureBasi(
  fetchedAt: string | null,
  nowMs: number,
  ambang: KesegaranAmbang = KESEGARAN_AMBANG,
): AlasanKesegaran {
  const fetched = parsed(fetchedAt);
  if (fetched == null) return { basi: true, alasan: ["stempel-tidak-ada"] };
  if (hariKerjaLewat(fetched, nowMs) > ambang.fixtureHariKerjaMax) {
    return { basi: true, alasan: ["fetched-at-lewat-ambang"] };
  }
  return { basi: false, alasan: [] };
}

/** Nama lama untuk DIBI. */
export const dibiFixtureBasi = fixtureBasi;

/**
 * Bacaan baris net._http_response: hanya status_code dan timed_out.
 * Jangan memasukkan header, isi body, atau antrean yang memuat Authorization.
 */
export function bacaanHttpCron(input: {
  statusCode: number | null;
  timedOut: boolean;
}): { gagal: boolean; alasan: string[] } {
  const alasan: string[] = [];
  if (input.timedOut) alasan.push("timeout");
  if (input.statusCode == null) alasan.push("status-kosong");
  else if (input.statusCode < 200 || input.statusCode >= 300) alasan.push("bukan-2xx");
  return { gagal: alasan.length > 0, alasan };
}

/** Bacaan cron.job_run_details.status. Bukan sambungan ke basis hidup. */
export function bacaanJobRun(input: { status: string | null }): { gagal: boolean } {
  return { gagal: input.status !== "succeeded" };
}
