import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { insertKejadianDenganKib } from "@/lib/sik/kejadian-write";

// Klien palsu: kejadian_operasi berisi satu KIB yang "baru saja" dibuat
// permintaan lain, tapi belum terlihat saat alokasi pertama dibaca.
function klienBentrok() {
  const kibTersimpan: string[] = [];
  let bacaan = 0;
  const sisipan: Array<Record<string, unknown>> = [];
  const client = {
    from() {
      const q = {
        _insert: null as Record<string, unknown> | null,
        select() { return q; },
        like() { return q; },
        neq() { return q; },
        insert(r: Record<string, unknown>) { q._insert = r; return q; },
        single() { return q; },
        then(res: (v: unknown) => unknown) {
          if (q._insert) {
            const kib = String(q._insert.kib);
            sisipan.push(q._insert);
            if (sisipan.length === 1 || kibTersimpan.includes(kib)) {
              kibTersimpan.push(kib);
              return Promise.resolve(res({
                data: null,
                error: { code: "23505", message: 'duplicate key value violates unique constraint "kejadian_operasi_kib_uidx"' },
              }));
            }
            kibTersimpan.push(kib);
            return Promise.resolve(res({ data: { id: "baru", kib }, error: null }));
          }
          bacaan += 1;
          // Bacaan pertama belum melihat KIB pesaing; bacaan berikutnya melihatnya.
          const data = bacaan === 1 ? [] : kibTersimpan.map((kib) => ({ kib }));
          return Promise.resolve(res({ data, error: null }));
        },
      };
      return q;
    },
  };
  return { client: client as never, sisipan };
}

describe("insertKejadianDenganKib (P1-07)", () => {
  it("mengalokasikan ulang KIB saat bentrok indeks unik", async () => {
    const { client, sisipan } = klienBentrok();
    const { data, error } = await insertKejadianDenganKib<{ id: string; kib: string }>(
      client,
      { kodeKabupaten: "1106", kodeJenis: 101, tarikh: "2026-12-01" },
      (alokasi) => ({ nama: "uji", ...alokasi }),
    );
    assert.equal(error, null);
    assert.ok(data);
    assert.equal(sisipan.length, 2);
    assert.notEqual(sisipan[0].kib, sisipan[1].kib);
  });
});

describe("tulisan 0 baris tidak dilaporkan sukses (C16)", () => {
  const baca = (p: string) => readFileSync(p, "utf8");
  it("PATCH/DELETE resource, DELETE kejadian, dan ubah fase memeriksa baris yang tersentuh", () => {
    const resource = baca("src/app/api/sik/resource/route.ts");
    assert.match(resource, /if \(!data\) return NextResponse\.json\(\{ error: "forbidden" \}, \{ status: 403 \}\)/);
    assert.match(resource, /terhapus\.length === 0/);
    assert.match(baca("src/app/api/sik/kejadian/[id]/route.ts"), /terhapus\.length === 0/);
    assert.match(baca("src/app/api/sik/kejadian/[id]/fase/route.ts"), /if \(!updated\) (return|\{)/);
  });

  it("ketiga jalur pembuatan kejadian memakai sisipan dengan ulang KIB", () => {
    for (const p of [
      "src/app/api/sik/kejadian/route.ts",
      "src/app/api/sik/verifikasi/route.ts",
      "src/app/api/sik/calon-kejadian/[id]/terima/route.ts",
    ]) {
      assert.match(baca(p), /insertKejadianDenganKib/, p);
      assert.doesNotMatch(baca(p), /allocateKib\(/, p);
    }
  });
});
