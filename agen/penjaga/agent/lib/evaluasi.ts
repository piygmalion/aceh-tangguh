/**
 * Penilaian kesegaran data SIK Aceh. Modul ini murni: menerima snapshot yang
 * sudah dibaca, tidak membuka jaringan, tidak membaca secret.
 *
 * Ambang diambil langsung dari modul aplikasi (`src/lib/pantau/kesegaran.ts`,
 * SRS KNF-KIN-8) supaya penjaga dan aplikasi tidak pernah berbeda angka.
 */
import {
  KESEGARAN_AMBANG,
  fixtureBasi,
  hariKerjaLewat,
  overlayLedgerBasi,
  weatherForecastBasi,
} from "../../../../src/lib/pantau/kesegaran";

export type Tingkat = "kritis" | "peringatan";

export type Temuan = {
  /** Kunci stabil, dipakai untuk mencocokkan issue insiden yang sudah terbuka. */
  kunci: string;
  judul: string;
  tingkat: Tingkat;
  alasan: string[];
  bukti: Record<string, string | number | boolean | null>;
};

export type Gagal = { gagal: string };

export type BarisOverlay = {
  layer_key: string;
  refreshed_at: string | null;
  ok: boolean | null;
  feature_count: number | null;
  error: string | null;
};
export type BarisCuaca = { kabupaten_kota: string; fetched_at: string | null; expires_at: string | null };
export type BarisMaritim = { kode: string; fetched_at: string | null };
export type BarisBrief = { brief_date: string; created_at: string | null };

export type Snapshot = {
  nowMs: number;
  overlay: BarisOverlay[] | Gagal;
  cuaca: BarisCuaca[] | Gagal;
  maritim: BarisMaritim[] | Gagal;
  dailyBrief: BarisBrief[] | Gagal;
  fixtureDibi: { fetchedAt: string | null } | Gagal;
  fixtureSipongi: { fetchedAt: string | null } | Gagal;
  endpoint: { path: string; status: number | null; galat?: string }[];
};

export type HasilPenilaian = { temuan: Temuan[]; segar: string[] };

/** Lapisan overlay hidup yang diisi cron (sama dengan `OVERLAY_LIVE_REFRESH_KEYS`). */
export const LAPISAN_OVERLAY = [
  "bmkgQuakes",
  "magmaQuakes",
  "magmaVolcanoes",
  "sipongiHotspots",
  "tatonasStations",
] as const;

const NAMA_LAPISAN: Record<string, string> = {
  bmkgQuakes: "Gempa BMKG",
  magmaQuakes: "Gempa vulkanik MAGMA",
  magmaVolcanoes: "Status gunung api MAGMA",
  sipongiHotspots: "Titik panas SiPongi",
  tatonasStations: "Pos duga air Tatonas",
};

/** Cache prakiraan maritim: refresh tiap 3 jam, TTL 6 jam (`src/lib/maritime.ts`). */
export const MARITIM_MAKS_MS = 6 * 60 * 60 * 1000;

/** Daily Brief terkirim 07:00 WIB dengan ulangan 07:20 dan 07:40. Diperiksa mulai 08:30 WIB. */
export const BRIEF_BATAS_MENIT_WIB = 8 * 60 + 30;

const WIB_MS = 7 * 60 * 60 * 1000;
const MENIT_MS = 60 * 1000;

function adalahGagal<T>(nilai: T | Gagal): nilai is Gagal {
  return typeof nilai === "object" && nilai !== null && "gagal" in nilai;
}

function umurMenit(iso: string | null, nowMs: number): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? Math.round((nowMs - t) / MENIT_MS) : null;
}

/** Tanggal kalender WIB, bentuk `YYYY-MM-DD`. */
export function tanggalWib(nowMs: number): string {
  return new Date(nowMs + WIB_MS).toISOString().slice(0, 10);
}

function menitWib(nowMs: number): number {
  const d = new Date(nowMs + WIB_MS);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

function temuanBaca(kunci: string, judul: string, galat: string): Temuan {
  return {
    kunci: `baca:${kunci}`,
    judul: `Penjaga tidak bisa membaca ${judul}`,
    tingkat: "peringatan",
    alasan: ["gagal-baca"],
    bukti: { galat: galat.slice(0, 300) },
  };
}

function nilaiOverlay(s: Snapshot, temuan: Temuan[], segar: string[]): void {
  if (adalahGagal(s.overlay)) {
    temuan.push(temuanBaca("overlay", "ledger overlay hidup", s.overlay.gagal));
    return;
  }
  const perLapisan = new Map(s.overlay.map((baris) => [baris.layer_key, baris]));
  for (const lapisan of LAPISAN_OVERLAY) {
    const kunci = `overlay:${lapisan}`;
    const baris = perLapisan.get(lapisan);
    const nama = NAMA_LAPISAN[lapisan] ?? lapisan;
    if (!baris) {
      temuan.push({
        kunci,
        judul: `${nama}: ledger overlay tidak punya baris`,
        tingkat: "kritis",
        alasan: ["stempel-tidak-ada"],
        bukti: { lapisan },
      });
      continue;
    }
    const hasil = overlayLedgerBasi(
      { refreshedAt: baris.refreshed_at, httpStatus: null, layers: [{ key: lapisan, ok: baris.ok === true }] },
      s.nowMs,
    );
    if (!hasil.basi) {
      segar.push(kunci);
      continue;
    }
    const umur = umurMenit(baris.refreshed_at, s.nowMs);
    const ambangMenit = KESEGARAN_AMBANG.overlayRefreshMaxMs / MENIT_MS;
    const kritis = umur == null || umur > 2 * ambangMenit;
    temuan.push({
      kunci,
      judul: baris.ok === false ? `${nama}: refresh terakhir gagal` : `${nama}: data basi`,
      tingkat: kritis ? "kritis" : "peringatan",
      alasan: hasil.alasan,
      bukti: {
        lapisan,
        refreshed_at: baris.refreshed_at,
        umur_menit: umur,
        ambang_menit: ambangMenit,
        ok: baris.ok,
        feature_count: baris.feature_count,
        error: baris.error ? baris.error.slice(0, 200) : null,
      },
    });
  }
}

function nilaiCuaca(s: Snapshot, temuan: Temuan[], segar: string[]): void {
  if (adalahGagal(s.cuaca)) {
    temuan.push(temuanBaca("cuaca", "cache cuaca", s.cuaca.gagal));
    return;
  }
  if (s.cuaca.length === 0) {
    temuan.push({
      kunci: "cuaca",
      judul: "Cache cuaca BMKG kosong",
      tingkat: "kritis",
      alasan: ["tidak-ada-baris"],
      bukti: { baris: 0 },
    });
    return;
  }
  const basi = s.cuaca.filter(
    (baris) => weatherForecastBasi({ expiresAt: baris.expires_at, fetchedAt: baris.fetched_at }, s.nowMs).basi,
  );
  if (basi.length === 0) {
    segar.push("cuaca");
    return;
  }
  const terbaru = s.cuaca
    .map((baris) => baris.fetched_at)
    .filter((nilai): nilai is string => Boolean(nilai))
    .sort()
    .at(-1) ?? null;
  temuan.push({
    kunci: "cuaca",
    judul: `Cache cuaca basi di ${basi.length} dari ${s.cuaca.length} kabupaten/kota`,
    tingkat: basi.length * 2 >= s.cuaca.length ? "kritis" : "peringatan",
    alasan: ["expires-at-atau-fetched-at-lewat"],
    bukti: {
      basi: basi.length,
      total: s.cuaca.length,
      contoh: basi
        .slice(0, 5)
        .map((baris) => baris.kabupaten_kota)
        .join(", "),
      fetched_at_terbaru: terbaru,
      umur_terbaru_menit: umurMenit(terbaru, s.nowMs),
    },
  });
}

function nilaiMaritim(s: Snapshot, temuan: Temuan[], segar: string[]): void {
  if (adalahGagal(s.maritim)) {
    temuan.push(temuanBaca("maritim", "cache prakiraan maritim", s.maritim.gagal));
    return;
  }
  const terbaru = s.maritim
    .map((baris) => baris.fetched_at)
    .filter((nilai): nilai is string => Boolean(nilai))
    .sort()
    .at(-1) ?? null;
  const umur = umurMenit(terbaru, s.nowMs);
  const batas = MARITIM_MAKS_MS / MENIT_MS;
  if (umur != null && umur <= batas) {
    segar.push("maritim");
    return;
  }
  temuan.push({
    kunci: "maritim",
    judul: s.maritim.length === 0 ? "Cache prakiraan maritim BMKG kosong" : "Prakiraan maritim BMKG basi",
    tingkat: umur == null || umur > 2 * batas ? "kritis" : "peringatan",
    alasan: [s.maritim.length === 0 ? "tidak-ada-baris" : "fetched-at-lewat-ambang"],
    bukti: { baris: s.maritim.length, fetched_at_terbaru: terbaru, umur_menit: umur, ambang_menit: batas },
  });
}

function nilaiBrief(s: Snapshot, temuan: Temuan[], segar: string[]): void {
  if (adalahGagal(s.dailyBrief)) {
    temuan.push(temuanBaca("daily-brief", "tabel Daily Brief", s.dailyBrief.gagal));
    return;
  }
  const hariIni = tanggalWib(s.nowMs);
  const ada = s.dailyBrief.some((baris) => baris.brief_date === hariIni);
  if (ada || menitWib(s.nowMs) < BRIEF_BATAS_MENIT_WIB) {
    segar.push("daily-brief");
    return;
  }
  const terakhir = s.dailyBrief.map((baris) => baris.brief_date).sort().at(-1) ?? null;
  temuan.push({
    kunci: "daily-brief",
    judul: `Daily Brief ${hariIni} belum tersusun`,
    tingkat: "peringatan",
    alasan: ["brief-hari-ini-tidak-ada"],
    bukti: { tanggal_wib: hariIni, brief_terakhir: terakhir },
  });
}

function nilaiFixture(
  kunci: string,
  nama: string,
  data: { fetchedAt: string | null } | Gagal,
  s: Snapshot,
  temuan: Temuan[],
  segar: string[],
): void {
  if (adalahGagal(data)) {
    temuan.push(temuanBaca(kunci, `fixture ${nama}`, data.gagal));
    return;
  }
  const hasil = fixtureBasi(data.fetchedAt, s.nowMs);
  if (!hasil.basi) {
    segar.push(kunci);
    return;
  }
  const t = data.fetchedAt ? Date.parse(data.fetchedAt) : Number.NaN;
  const lewat = Number.isFinite(t) ? hariKerjaLewat(t, s.nowMs) : null;
  temuan.push({
    kunci,
    judul: `Fixture ${nama} basi`,
    tingkat: lewat == null || lewat > 2 * KESEGARAN_AMBANG.fixtureHariKerjaMax ? "kritis" : "peringatan",
    alasan: hasil.alasan,
    bukti: {
      fetched_at: data.fetchedAt,
      hari_kerja_lewat: lewat,
      ambang_hari_kerja: KESEGARAN_AMBANG.fixtureHariKerjaMax,
    },
  });
}

function nilaiEndpoint(s: Snapshot, temuan: Temuan[], segar: string[]): void {
  for (const hasil of s.endpoint) {
    const kunci = `endpoint:${hasil.path}`;
    if (hasil.status != null && hasil.status >= 200 && hasil.status < 300) {
      segar.push(kunci);
      continue;
    }
    temuan.push({
      kunci,
      judul: `Endpoint publik ${hasil.path} tidak sehat`,
      tingkat: "kritis",
      alasan: [hasil.status == null ? "tidak-terjangkau" : "bukan-2xx"],
      bukti: { path: hasil.path, status: hasil.status, galat: hasil.galat?.slice(0, 200) ?? null },
    });
  }
}

export function nilaiSnapshot(s: Snapshot): HasilPenilaian {
  const temuan: Temuan[] = [];
  const segar: string[] = [];
  nilaiOverlay(s, temuan, segar);
  nilaiCuaca(s, temuan, segar);
  nilaiMaritim(s, temuan, segar);
  nilaiBrief(s, temuan, segar);
  nilaiFixture("fixture:dibi", "DIBI BNPB", s.fixtureDibi, s, temuan, segar);
  nilaiFixture("fixture:sipongi", "SiPongi", s.fixtureSipongi, s, temuan, segar);
  nilaiEndpoint(s, temuan, segar);
  return { temuan, segar };
}
