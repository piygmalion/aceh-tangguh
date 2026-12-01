import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { formatJutaRupiah, paparanFor, type PaparanPayload } from "./paparan-inarisk";

const payload = JSON.parse(
  readFileSync(path.join(process.cwd(), "public/fixtures/paparan-inarisk.json"), "utf8"),
) as PaparanPayload;

describe("DATA-30 paparan InaRISK", () => {
  it("covers 23 kab/kota and states the kerugian unit", () => {
    assert.equal(payload.kabupaten_kota.length, 23);
    assert.equal(payload.metadata.satuan_kerugian, "juta rupiah");
    assert.match(payload.metadata.catatan ?? "", /Bukan korban/);
  });

  it("drops COVID-19 and Multi Bahaya", () => {
    for (const row of payload.kabupaten_kota) {
      for (const key of Object.keys(row.paparan)) {
        assert.ok(!/covid|multi/i.test(key), `${row.kabupaten_kota} has ${key}`);
      }
    }
  });

  it("joins kab names with or without the Kota prefix", () => {
    const a = paparanFor(payload, "Banda Aceh", "gempabumi");
    const b = paparanFor(payload, "Kota Banda Aceh", "gempabumi");
    assert.ok(a);
    assert.deepEqual(a, b);
    assert.equal(a?.jiwa_terpapar, 251288);
  });

  it("returns undefined when InaRISK has no row", () => {
    // InaRISK has volcano exposure for only 8 kab/kota.
    const withVolcano = payload.kabupaten_kota.filter((r) => r.paparan.letusan_gunung_api);
    assert.ok(withVolcano.length < 23);
    const without = payload.kabupaten_kota.find((r) => !r.paparan.letusan_gunung_api);
    assert.equal(paparanFor(payload, without?.kabupaten_kota, "letusan_gunung_api"), undefined);
    assert.equal(paparanFor(payload, "Bukan Kabupaten", "banjir"), undefined);
    assert.equal(paparanFor(payload, "", "banjir"), undefined);
  });

  it("formats juta rupiah without inventing a unit", () => {
    assert.equal(formatJutaRupiah(2_460_445), "Rp 2,46 triliun");
    assert.equal(formatJutaRupiah(984_186), "Rp 984,19 miliar");
    assert.equal(formatJutaRupiah(903), "Rp 903 juta");
    assert.equal(formatJutaRupiah(2_460_445, "en"), "IDR 2.46 trillion");
  });
});
