import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { matchGuideIntent } from "./match";
import type { GuideLocale } from "./types";

/**
 * Tabel regresi intent Tanggapi (Fase 4.1). Pertanyaan ditulis seperti warga
 * dan staf bertanya. `harap` adalah intent, atau "darurat"/"luar" untuk alasan
 * emergency/out_of_scope. `bukan` menandai intent yang tidak boleh muncul.
 */
type Kasus = { q: string; l?: GuideLocale; harap?: string; bukan?: string };

const KASUS: Kasus[] = [
  // Darurat
  { q: "tolong ada orang tenggelam di sungai", harap: "darurat" },
  { q: "perlu ambulans sekarang", harap: "darurat" },
  { q: "butuh ambulans di lhokseumawe", harap: "darurat" },
  { q: "keluarga saya terjebak banjir di atap", harap: "darurat" },
  { q: "ada warga tertimbun longsor", harap: "darurat" },
  { q: "anak saya hanyut terseret arus", harap: "darurat" },
  { q: "minta tolong rumah kami terendam", harap: "darurat" },
  { q: "bapak saya terluka kena reruntuhan", harap: "darurat" },
  { q: "SOS banjir besar", harap: "darurat" },
  { q: "I need an ambulance", l: "en", harap: "darurat" },
  { q: "my family is trapped by the flood", l: "en", harap: "darurat" },
  { q: "someone is drowning help us", l: "en", harap: "darurat" },
  { q: "I'm injured", l: "en", harap: "darurat" },
  // Bukan darurat walau ada kata "tolong"/"help"
  { q: "tolong jelaskan cara melapor", bukan: "darurat" },
  { q: "can you help me find the map", l: "en", bukan: "darurat" },
  { q: "luka-luka akibat gempa tahun 2004 berapa", bukan: "darurat" },
  // Pertanyaan data dengan kata keadaan korban bukan darurat (review #191)
  { q: "berapa korban terluka banjir aceh utara 2025", bukan: "darurat" },
  { q: "berapa rumah hanyut di aceh tamiang", bukan: "darurat" },
  { q: "data warga tertimbun longsor", bukan: "darurat" },
  { q: "jumlah orang tenggelam tahun lalu", bukan: "darurat" },
  { q: "how many people were injured in the 2004 tsunami", l: "en", bukan: "darurat" },
  // Permintaan pertolongan tetap darurat walau ada penanda data
  { q: "tolong kami ada 3 orang tertimbun", harap: "darurat" },
  { q: "berapa nomor ambulans terdekat", harap: "darurat" },
  // Nomor penting
  { q: "nomor BPBD aceh utara", harap: "nomor" },
  { q: "telepon bpbd", harap: "nomor" },
  { q: "nomor darurat", harap: "nomor" },
  { q: "nomor penting pusdalops", harap: "nomor" },
  { q: "kontak bpba", harap: "nomor" },
  { q: "emergency number", l: "en", harap: "nomor" },
  // Lapor
  { q: "bagaimana cara melapor kembali?", harap: "lapor" },
  { q: "cara lapor kejadian banjir", harap: "lapor" },
  { q: "how do I report an incident", l: "en", harap: "lapor" },
  // Luar Aceh dan nama tempat Aceh yang mirip
  { q: "banjir di jakarta", harap: "luar" },
  { q: "cuaca di kota medan", harap: "luar" },
  { q: "gempa di sumatera barat", harap: "luar" },
  { q: "banjir di kota padang", harap: "luar" },
  { q: "banjir di padang tiji", bukan: "luar" },
  { q: "medan jalan ke lokasi longsor sulit", bukan: "luar" },
  { q: "saya mau pulang kembali ke banda aceh", bukan: "luar" },
  { q: "balik kembali ke peta", bukan: "luar" },
  // Kata yang dulu cocok sebagai potongan
  { q: "petani terdampak kekeringan", bukan: "peta" },
  { q: "relawan dibimbing siapa", bukan: "dibi" },
  { q: "kemitraan desa", bukan: "mitra" },
  // Peta, cuaca, peringatan
  { q: "buka peta", harap: "peta" },
  { q: "lihat petanya", harap: "peta" },
  { q: "cuaca banda aceh hari ini", harap: "cuaca" },
  { q: "ada peringatan dini?", harap: "peringatan" },
  // Destana, DIBI, IRBI, KRB
  { q: "destana pidie jaya", harap: "destana" },
  { q: "desa tangguh bencana di aceh besar", harap: "destana" },
  { q: "data dibi aceh", harap: "dibi" },
  { q: "indeks risiko bencana irbi", harap: "irbi" },
  // Kejadian dan analisis
  { q: "kejadian banjir di aceh utara 2024", harap: "kejadian" },
  { q: "banjir aceh tamiang", harap: "kejadian" },
  // Pelatihan, mitra, publikasi, tentang, tur
  { q: "jadwal pelatihan", harap: "pelatihan" },
  { q: "mulai tur situs", harap: "tour" },
];

function hasil(q: string, l: GuideLocale): string {
  const m = matchGuideIntent(q, l);
  if (m.reason === "emergency") return "darurat";
  if (m.reason === "out_of_scope") return "luar";
  return m.intent;
}

describe("tabel regresi intent Tanggapi", () => {
  for (const k of KASUS) {
    it(`${k.q} → ${k.harap ?? `bukan ${k.bukan}`}`, () => {
      const r = hasil(k.q, k.l ?? "id");
      if (k.harap) assert.equal(r, k.harap);
      if (k.bukan) assert.notEqual(r, k.bukan);
    });
  }
});

describe("redaksi nomor telepon Tanggapi (B11, C10)", async () => {
  const { sanitizeUnknownQuery, sanitizeBotThreadBody } = await import("./unknown");
  for (const q of [
    "hubungi 0812-3456-7890",
    "wa saya 0812 3456 7890",
    "+62 812-3456-7890",
    "nomor saya 0812.3456.7890",
    "6281234567890",
    "nik 1171 0123 4567 8901",
  ]) {
    it(`meredaksi: ${q}`, () => {
      assert.doesNotMatch(sanitizeUnknownQuery(q), /3456|4567/);
    });
  }
  it("tanggal dan tahun tidak ikut diredaksi", () => {
    assert.equal(sanitizeUnknownQuery("banjir 2024-12-01 tahun 2024"), "banjir 2024-12-01 tahun 2024");
  });
  it("nomor resmi di jawaban bot tetap utuh", () => {
    assert.match(sanitizeBotThreadBody("Pusdalops BPBA: 0811-2233-4455 atau 112"), /0811-2233-4455/);
  });
});
