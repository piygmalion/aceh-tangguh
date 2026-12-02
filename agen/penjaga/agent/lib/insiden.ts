/**
 * Siklus hidup issue insiden di GitHub. `rencanakanInsiden` murni dan diuji;
 * `sinkronkanInsiden` menjalankan rencana itu lewat REST.
 *
 * Satu issue bisa memegang beberapa kunci (misalnya lima lapisan overlay yang
 * basi bersamaan karena satu cron mati). Issue ditutup otomatis bila semua
 * kuncinya sudah pulih. Komentar hanya ditulis saat buka, eskalasi, dan tutup,
 * jadi pemeriksaan 30 menitan tidak membanjiri notifikasi.
 */
import type { Temuan, Tingkat } from "./evaluasi";
import { GitHubApiError, githubRequest, jalurRepo } from "./github-api";
import { LABEL_INSIDEN, LABEL_PENJAGA } from "./konfigurasi";

export type IssueInsiden = {
  number: number;
  title: string;
  body: string;
  labels: string[];
  html_url: string;
};

export type RencanaInsiden = {
  /** Temuan baru yang belum dipegang issue terbuka mana pun. Dibuka sebagai satu issue. */
  buka: Temuan[];
  perbarui: { issue: IssueInsiden; badanBaru: string; eskalasi: boolean; pulihSebagian: string[] }[];
  tutup: IssueInsiden[];
};

const POLA_KUNCI = /<!-- penjaga:kunci=(\S+) -->/g;

export function labelTingkat(tingkat: Tingkat): string {
  return `tingkat:${tingkat}`;
}

export function kunciDariBadan(body: string): string[] {
  return [...body.matchAll(POLA_KUNCI)].map((cocok) => cocok[1]!).filter(Boolean);
}

function tingkatTertinggi(temuan: Temuan[]): Tingkat {
  return temuan.some((t) => t.tingkat === "kritis") ? "kritis" : "peringatan";
}

function sel(nilai: string): string {
  return nilai.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

function buktiRingkas(bukti: Temuan["bukti"]): string {
  return Object.entries(bukti)
    .filter(([, nilai]) => nilai !== null && nilai !== "")
    .map(([kunci, nilai]) => `${kunci}=${String(nilai)}`)
    .join("; ");
}

/** Judul issue untuk sekumpulan temuan baru. */
export function judulInsiden(temuan: Temuan[]): string {
  if (temuan.length === 1) return `[Insiden] ${temuan[0]!.judul}`;
  const nama = temuan.map((t) => t.judul.split(":")[0]!.trim());
  const ringkas = nama.slice(0, 3).join(", ") + (nama.length > 3 ? `, +${nama.length - 3}` : "");
  return `[Insiden] ${temuan.length} sumber data bermasalah: ${ringkas}`;
}

/**
 * Badan issue: tabel status hidup per kunci. Tidak memuat jam pemeriksaan,
 * supaya badan hanya berubah (dan di-PATCH) bila statusnya benar-benar berubah.
 */
export function renderBadan(kunci: string[], aktif: Map<string, Temuan>, judulLama: Map<string, string> = new Map()): string {
  const baris = kunci.map((k) => {
    const t = aktif.get(k);
    if (!t) return `| \`${k}\` | ✅ pulih | — | ${sel(judulLama.get(k) ?? "")} | — |`;
    const ikon = t.tingkat === "kritis" ? "🔴" : "🟠";
    return `| \`${k}\` | ${ikon} aktif | ${t.tingkat} | ${sel(t.judul)} | ${sel(buktiRingkas(t.bukti))} |`;
  });
  const penanda = kunci.map((k) => {
    const judul = aktif.get(k)?.judul ?? judulLama.get(k) ?? "";
    return `<!-- penjaga:kunci=${k} -->\n<!-- penjaga:judul=${k}=${judul.replace(/--/g, "—").replace(/\s+/g, " ")} -->`;
  });
  return [
    "Insiden ini dibuka otomatis oleh **Penjaga SIK Aceh** karena data melewati ambang kesegaran SRS KNF-KIN-8 atau endpoint publik gagal.",
    "",
    "| Kunci | Status | Tingkat | Ringkasan | Bukti |",
    "| --- | --- | --- | --- | --- |",
    ...baris,
    "",
    "Tabel ini diperbarui otomatis setiap pemeriksaan (tiap 30 menit). Issue ditutup otomatis setelah semua kunci pulih.",
    "Laporan investigasi penjaga ada di komentar di bawah. Penjaga tidak menjalankan ulang workflow, tidak menulis basis data, dan tidak mengubah kode.",
    "",
    ...penanda,
  ].join("\n");
}

export function judulDariBadan(body: string): Map<string, string> {
  const peta = new Map<string, string>();
  for (const cocok of body.matchAll(/<!-- penjaga:judul=(\S+?)=(.*?) -->/g)) {
    peta.set(cocok[1]!, cocok[2]!);
  }
  return peta;
}

export function rencanakanInsiden(temuan: Temuan[], terbuka: IssueInsiden[]): RencanaInsiden {
  const aktif = new Map(temuan.map((t) => [t.kunci, t]));
  const dipegang = new Set<string>();
  const perbarui: RencanaInsiden["perbarui"] = [];
  const tutup: IssueInsiden[] = [];

  for (const issue of terbuka) {
    const kunci = kunciDariBadan(issue.body);
    if (kunci.length === 0) continue; // bukan issue buatan penjaga
    kunci.forEach((k) => dipegang.add(k));
    const masihAktif = kunci.filter((k) => aktif.has(k));
    if (masihAktif.length === 0) {
      tutup.push(issue);
      continue;
    }
    const judulLama = judulDariBadan(issue.body);
    const badanBaru = renderBadan(kunci, aktif, judulLama);
    const kritisSekarang = masihAktif.some((k) => aktif.get(k)!.tingkat === "kritis");
    const eskalasi = kritisSekarang && !issue.labels.includes(labelTingkat("kritis"));
    const statusLama = new Map(
      [...issue.body.matchAll(/\| `(\S+)` \| (✅ pulih|🔴 aktif|🟠 aktif) \|/g)].map((c) => [c[1]!, c[2]!]),
    );
    const pulihSebagian = kunci.filter((k) => !aktif.has(k) && statusLama.get(k) !== "✅ pulih");
    if (badanBaru !== issue.body || eskalasi) {
      perbarui.push({ issue, badanBaru, eskalasi, pulihSebagian });
    }
  }

  const buka = temuan.filter((t) => !dipegang.has(t.kunci));
  return { buka, perbarui, tutup };
}

async function pastikanLabel(): Promise<void> {
  const label = [
    { name: LABEL_INSIDEN, color: "b42318", description: "Insiden data atau layanan yang perlu segera ditangani" },
    { name: LABEL_PENJAGA, color: "1f6feb", description: "Dibuat oleh Penjaga SIK Aceh" },
    { name: labelTingkat("kritis"), color: "b42318", description: "Data peringatan publik basi atau endpoint mati" },
    { name: labelTingkat("peringatan"), color: "f79009", description: "Data mulai basi, belum kritis" },
  ];
  for (const l of label) {
    try {
      await githubRequest("POST", jalurRepo("/labels"), l);
    } catch (error) {
      if (!(error instanceof GitHubApiError && error.status === 422)) throw error; // 422 = sudah ada
    }
  }
}

export async function daftarInsidenTerbuka(): Promise<IssueInsiden[]> {
  const data = await githubRequest<
    { number: number; title: string; body: string | null; html_url: string; labels: { name: string }[]; pull_request?: unknown }[]
  >("GET", jalurRepo(`/issues?state=open&labels=${LABEL_INSIDEN},${LABEL_PENJAGA}&per_page=100`));
  return data
    .filter((issue) => !issue.pull_request)
    .map((issue) => ({
      number: issue.number,
      title: issue.title,
      body: issue.body ?? "",
      html_url: issue.html_url,
      labels: issue.labels.map((l) => l.name),
    }));
}

export type HasilSinkron = {
  dibuka: IssueInsiden[];
  diperbarui: number[];
  dieskalasi: number[];
  ditutup: number[];
};

export async function sinkronkanInsiden(temuan: Temuan[]): Promise<HasilSinkron> {
  const terbuka = await daftarInsidenTerbuka();
  const rencana = rencanakanInsiden(temuan, terbuka);
  const hasil: HasilSinkron = { dibuka: [], diperbarui: [], dieskalasi: [], ditutup: [] };

  if (rencana.buka.length > 0 || rencana.perbarui.some((p) => p.eskalasi)) await pastikanLabel();

  for (const issue of rencana.tutup) {
    await githubRequest("POST", jalurRepo(`/issues/${issue.number}/comments`), {
      body: "✅ Semua kunci pada insiden ini sudah kembali segar pada pemeriksaan terakhir. Issue ditutup otomatis oleh Penjaga SIK Aceh. Buka kembali bila masalah berulang atau akar masalah belum ditangani.",
    });
    await githubRequest("PATCH", jalurRepo(`/issues/${issue.number}`), { state: "closed", state_reason: "completed" });
    hasil.ditutup.push(issue.number);
  }

  for (const { issue, badanBaru, eskalasi, pulihSebagian } of rencana.perbarui) {
    if (badanBaru !== issue.body) {
      await githubRequest("PATCH", jalurRepo(`/issues/${issue.number}`), { body: badanBaru });
      hasil.diperbarui.push(issue.number);
    }
    if (pulihSebagian.length > 0) {
      await githubRequest("POST", jalurRepo(`/issues/${issue.number}/comments`), {
        body: `Pulih sebagian: ${pulihSebagian.map((k) => `\`${k}\``).join(", ")} sudah segar kembali. Kunci lain masih aktif.`,
      });
    }
    if (eskalasi) {
      await githubRequest("POST", jalurRepo(`/issues/${issue.number}/labels`), { labels: [labelTingkat("kritis")] });
      try {
        await githubRequest("DELETE", jalurRepo(`/issues/${issue.number}/labels/${encodeURIComponent(labelTingkat("peringatan"))}`));
      } catch (error) {
        if (!(error instanceof GitHubApiError && error.status === 404)) throw error;
      }
      await githubRequest("POST", jalurRepo(`/issues/${issue.number}/comments`), {
        body: "🔴 **Eskalasi ke kritis.** Data sudah lewat dua kali ambang atau endpoint publik gagal. Mohon segera ditangani; lihat tabel di badan issue.",
      });
      hasil.dieskalasi.push(issue.number);
    }
  }

  if (rencana.buka.length > 0) {
    const kunci = rencana.buka.map((t) => t.kunci);
    const aktif = new Map(rencana.buka.map((t) => [t.kunci, t]));
    const dibuat = await githubRequest<{ number: number; title: string; body: string; html_url: string }>(
      "POST",
      jalurRepo("/issues"),
      {
        title: judulInsiden(rencana.buka),
        body: renderBadan(kunci, aktif),
        labels: [LABEL_INSIDEN, LABEL_PENJAGA, labelTingkat(tingkatTertinggi(rencana.buka))],
      },
    );
    hasil.dibuka.push({ ...dibuat, labels: [LABEL_INSIDEN, LABEL_PENJAGA] });
  }

  return hasil;
}
