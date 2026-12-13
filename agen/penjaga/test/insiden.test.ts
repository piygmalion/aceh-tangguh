import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { Temuan } from "../agent/lib/evaluasi";
import {
  judulInsiden,
  kunciDariBadan,
  labelTingkat,
  rencanakanInsiden,
  renderBadan,
  type IssueInsiden,
} from "../agent/lib/insiden";

function temuan(kunci: string, tingkat: Temuan["tingkat"] = "peringatan", judul = `Judul ${kunci}`): Temuan {
  return { kunci, judul, tingkat, alasan: ["x"], bukti: { umur_menit: 45 } };
}

function issue(nomor: number, isi: Temuan[], labels: string[] = ["insiden", "penjaga", labelTingkat("peringatan")]): IssueInsiden {
  return {
    number: nomor,
    title: judulInsiden(isi),
    body: renderBadan(
      isi.map((t) => t.kunci),
      new Map(isi.map((t) => [t.kunci, t])),
    ),
    labels,
    html_url: `https://github.com/o/r/issues/${nomor}`,
  };
}

describe("rencanakanInsiden", () => {
  it("temuan baru tanpa issue terbuka → dibuka dalam satu issue", () => {
    const r = rencanakanInsiden([temuan("cuaca"), temuan("maritim")], []);
    assert.deepEqual(
      r.buka.map((t) => t.kunci),
      ["cuaca", "maritim"],
    );
    assert.equal(r.perbarui.length, 0);
    assert.equal(r.tutup.length, 0);
  });

  it("temuan yang sama berulang → tidak membuka issue baru dan tidak menyentuh badan", () => {
    const t = temuan("cuaca");
    const r = rencanakanInsiden([t], [issue(7, [t])]);
    assert.deepEqual(r, { buka: [], perbarui: [], tutup: [] });
  });

  it("semua kunci pulih → issue ditutup", () => {
    const r = rencanakanInsiden([], [issue(7, [temuan("cuaca"), temuan("maritim")])]);
    assert.deepEqual(
      r.tutup.map((i) => i.number),
      [7],
    );
  });

  it("pulih sebagian → badan diperbarui dan dicatat sekali", () => {
    const awal = issue(7, [temuan("cuaca"), temuan("maritim")]);
    const r = rencanakanInsiden([temuan("cuaca")], [awal]);
    assert.equal(r.perbarui.length, 1);
    assert.deepEqual(r.perbarui[0]!.pulihSebagian, ["maritim"]);
    assert.match(r.perbarui[0]!.badanBaru, /`maritim` \| ✅ pulih \| — \| Judul maritim/);

    // Putaran berikutnya dengan badan yang sudah diperbarui: tidak ada perubahan lagi.
    const setelah = { ...awal, body: r.perbarui[0]!.badanBaru };
    assert.deepEqual(rencanakanInsiden([temuan("cuaca")], [setelah]), { buka: [], perbarui: [], tutup: [] });
  });

  it("naik ke kritis → eskalasi sekali, lalu diam setelah label kritis terpasang", () => {
    const awal = issue(7, [temuan("overlay:bmkgQuakes")]);
    const kritis = temuan("overlay:bmkgQuakes", "kritis");
    const r = rencanakanInsiden([kritis], [awal]);
    assert.equal(r.perbarui[0]!.eskalasi, true);

    const setelah: IssueInsiden = {
      ...awal,
      body: r.perbarui[0]!.badanBaru,
      labels: ["insiden", "penjaga", labelTingkat("kritis")],
    };
    assert.deepEqual(rencanakanInsiden([kritis], [setelah]), { buka: [], perbarui: [], tutup: [] });
  });

  it("kunci baru saat ada insiden lain terbuka → issue baru terpisah", () => {
    const r = rencanakanInsiden([temuan("cuaca"), temuan("fixture:dibi")], [issue(7, [temuan("cuaca")])]);
    assert.deepEqual(
      r.buka.map((t) => t.kunci),
      ["fixture:dibi"],
    );
  });

  it("issue berlabel insiden tanpa penanda penjaga diabaikan", () => {
    const manual: IssueInsiden = { number: 9, title: "Insiden manual", body: "ditulis manusia", labels: ["insiden", "penjaga"], html_url: "" };
    const r = rencanakanInsiden([temuan("cuaca")], [manual]);
    assert.deepEqual(r.tutup, []);
    assert.equal(r.buka.length, 1);
  });
});

describe("renderBadan dan judul", () => {
  it("penanda kunci bisa dibaca ulang, termasuk kunci endpoint dengan garis miring", () => {
    const t = temuan("endpoint:/api/peringatan-dini", "kritis");
    const badan = renderBadan([t.kunci], new Map([[t.kunci, t]]));
    assert.deepEqual(kunciDariBadan(badan), ["endpoint:/api/peringatan-dini"]);
  });

  it("judul ringkas untuk banyak temuan", () => {
    const judul = judulInsiden([
      temuan("a", "peringatan", "Gempa BMKG: data basi"),
      temuan("b", "peringatan", "Status gunung api MAGMA: data basi"),
      temuan("c", "peringatan", "Titik panas SiPongi: data basi"),
      temuan("d", "peringatan", "Pos duga air Tatonas: data basi"),
    ]);
    assert.equal(judul, "[Insiden] 4 sumber data bermasalah: Gempa BMKG, Status gunung api MAGMA, Titik panas SiPongi, +1");
  });

  it("isi tabel tidak bisa memecah Markdown", () => {
    const t = temuan("cuaca", "peringatan", "a | b\nc");
    const badan = renderBadan([t.kunci], new Map([[t.kunci, t]]));
    assert.match(badan, /a \\\| b c/);
  });
});
