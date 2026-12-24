import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const ROOT = process.cwd();
const src = readFileSync(join(ROOT, "src/components/kejadian/KejadianTable.tsx"), "utf8");

/** Potongan sumber daftar kartu ponsel: dari penanda awal sampai pembungkus tabel desktop. */
function bagianKartu(): string {
  const awal = src.indexOf('data-kejadian-kartu-ponsel');
  const akhir = src.indexOf('data-kejadian-tabel-desktop');
  assert.ok(awal > -1, "penanda daftar kartu ponsel tidak ada");
  assert.ok(akhir > awal, "pembungkus tabel desktop harus setelah daftar kartu");
  return src.slice(awal, akhir);
}

describe("Tabel Kejadian sebagai kartu di ponsel (D5)", () => {
  it("memuat daftar md:hidden berisi <article per baris", () => {
    const kartu = bagianKartu();
    assert.match(src, /className="[^"]*\bmd:hidden\b[^"]*"\s+data-kejadian-kartu-ponsel/);
    assert.match(kartu, /<ul\b/);
    assert.match(kartu, /<li\s+key=\{row\.id\}/);
    assert.match(kartu, /<article\b/);
  });

  it("pembungkus tabel desktop ber-hidden md:block dan tabelnya tetap ada", () => {
    assert.match(
      src,
      /className="hidden overflow-x-auto md:block"\s+data-kejadian-tabel-desktop/
    );
    assert.match(src, /<table className="min-w-\[960px\] w-full border-collapse text-left text-sm">/);
    assert.equal((src.match(/<th /g) ?? []).length, 9, "sembilan kolom desktop tetap");
  });

  it("kolom waktu tabel, kartu, dan dialog detail memanggil formatHariTanggal", () => {
    assert.match(src, /from "@\/lib\/format-hari-tanggal"/);
    assert.match(src, /useLocale\(\)/);
    assert.doesNotMatch(src, /<div>\{row\.hari_tanggal\}<\/div>/);
    assert.match(src, /formatHariTanggal\(row\.hari_tanggal, locale\)/);
    assert.match(src, /formatHariTanggal\(detail\.hari_tanggal, locale\)/);
    assert.match(bagianKartu(), /formatHariTanggal\(row\.hari_tanggal, locale\)/);
  });

  it("unduhan CSV dan KML tetap memakai hari_tanggal mentah", () => {
    assert.match(src, /r\.jenis_bencana,\n\s+r\.hari_tanggal,/);
    assert.match(src, /\$\{r\.jenis_bencana\} — \$\{r\.hari_tanggal\}/);
  });

  it("kartu: jenis + chip status tidak pecah, lokasi maks dua baris, Detail selebar kartu", () => {
    const kartu = bagianKartu();
    assert.match(kartu, /<h3\b[^>]*\btruncate\b/);
    assert.match(kartu, /<StatusChip[^>]*whitespace-nowrap/);
    assert.match(kartu, /line-clamp-2/);
    assert.match(kartu, /<Button[^>]*className="[^"]*\bw-full\b[^"]*"[^>]*>/);
    assert.match(kartu, /onClick=\{\(\) => setDetail\(row\)\}/);
  });

  it("kartu bisa dipakai papan ketik dan pembaca layar", () => {
    const kartu = bagianKartu();
    // Tombol asli, bukan kartu yang bisa diklik.
    assert.doesNotMatch(kartu, /<article[^>]*onClick/);
    assert.doesNotMatch(kartu, /role="button"|tabIndex/);
    assert.match(kartu, /<article[^>]*aria-labelledby=\{judulId\}/);
    assert.match(kartu, /<h3[^>]*id=\{judulId\}/);
    // Semua tombol bernama "Detail"; keterangan menunjuk judul dan waktu kartunya.
    assert.match(kartu, /aria-describedby=\{`\$\{judulId\} \$\{waktuId\}`\}/);
    assert.match(kartu, /<ul[^>]*aria-label=\{t\("title"\)\}/);
  });

  it("keadaan memuat, gagal, dan kosong tetap jujur di ponsel", () => {
    const kartu = bagianKartu();
    assert.match(kartu, /t\("loading"\)/);
    assert.match(kartu, /t\("error"\)/);
    assert.match(kartu, /t\("empty"\)/);
    // Gagal dicek sebelum kosong supaya sumber gagal tidak tampil sebagai "tidak ada".
    assert.ok(kartu.indexOf('t("error")') < kartu.indexOf('t("empty")'));
  });

  it("meninggal dan pengungsi hanya tampil bila ada, lewat next-intl", () => {
    const kartu = bagianKartu();
    assert.match(kartu, /t\("detail\.meninggal"\)/);
    assert.match(kartu, /t\("detail\.pengungsi"\)/);
    assert.match(kartu, /adaAngka\(row\.jumlah_korban\?\.meninggal\)/);
    assert.match(kartu, /adaAngka\(row\.pengungsi\)/);
    for (const loc of ["id", "en"]) {
      const pesan = JSON.parse(readFileSync(join(ROOT, `messages/${loc}.json`), "utf8"));
      const ns = pesan.dataBencana;
      for (const kunci of ["title", "loading", "error", "empty"]) {
        assert.equal(typeof ns[kunci], "string", `${loc}: dataBencana.${kunci}`);
      }
      assert.equal(typeof ns.cols.detail, "string");
      assert.equal(typeof ns.detail.meninggal, "string");
      assert.equal(typeof ns.detail.pengungsi, "string");
    }
  });
});
