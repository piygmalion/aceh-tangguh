import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { emptyKorbanTerpilah, rollupDampakFields } from "@/lib/sik/juklak";
import { recomputeIsBencana, simpanMengungsiKeDampak } from "@/lib/sik/kejadian-write";

// Pengganti kecil query builder supabase-js (tanpa RLS), cukup untuk fungsi di
// kejadian-write.ts yang menerima klien sebagai argumen.
type Row = Record<string, unknown>;
type Db = Record<string, Row[]>;

function fakeSupabase(db: Db) {
  let seq = 0;
  class Q {
    private filters: Array<(r: Row) => boolean> = [];
    private op: "select" | "insert" | "update" = "select";
    private payload: Row = {};
    private orders: Array<[string, boolean]> = [];
    private lim: number | null = null;
    private single = false;
    constructor(private table: string) {}
    select() { return this; }
    eq(c: string, v: unknown) { this.filters.push((r) => r[c] === v); return this; }
    lt(c: string, v: unknown) { this.filters.push((r) => String(r[c]) < String(v)); return this; }
    order(c: string, o?: { ascending?: boolean }) { this.orders.push([c, o?.ascending !== false]); return this; }
    limit(n: number) { this.lim = n; return this; }
    maybeSingle() { this.single = true; return this; }
    insert(r: Row) { this.op = "insert"; this.payload = r; return this; }
    update(p: Row) { this.op = "update"; this.payload = p; return this; }
    private run() {
      const t = (db[this.table] ??= []);
      if (this.op === "insert") {
        seq += 1;
        const row = { id: `baru-${seq}`, created_at: `2026-12-09T00:00:0${seq}Z`, ...this.payload };
        t.push(row);
        return { data: row, error: null };
      }
      let out = t.filter((r) => this.filters.every((f) => f(r)));
      if (this.op === "update") out.forEach((r) => Object.assign(r, this.payload));
      for (const [c, asc] of [...this.orders].reverse()) {
        out = [...out].sort((a, b) => String(a[c]).localeCompare(String(b[c])) * (asc ? 1 : -1));
      }
      if (this.lim != null) out = out.slice(0, this.lim);
      return { data: this.single ? (out[0] ?? null) : out, error: null };
    }
    then<T>(res: (v: { data: unknown; error: null }) => T) {
      return Promise.resolve(res(this.run()));
    }
  }
  return { from: (table: string) => new Q(table) } as never;
}

const K = "kejadian-1";
const mengungsiEnamJiwa = () => {
  const m = emptyKorbanTerpilah();
  m.mengungsi.dewasa = { L: 3, P: 3 };
  return m.mengungsi;
};

describe("rollupDampakFields per kategori (P5-02)", () => {
  it("matriks yang hanya berisi mengungsi tidak menolkan meninggal, hilang, menderita", () => {
    const matrix = emptyKorbanTerpilah();
    matrix.mengungsi.dewasa = { L: 10, P: 12 };
    const rolled = rollupDampakFields({ meninggal: 3, hilang: 1, menderita: 40, korban_terpilah: matrix });
    assert.equal(rolled.meninggal, 3);
    assert.equal(rolled.hilang, 1);
    assert.equal(rolled.menderita, 40);
    assert.equal(rolled.mengungsi, 22);
  });

  it("kategori yang diisi di matriks tetap mengalahkan angka skalar", () => {
    const matrix = emptyKorbanTerpilah();
    matrix.meninggal.dewasa = { L: 2, P: 0 };
    const rolled = rollupDampakFields({ meninggal: 9, korban_terpilah: matrix });
    assert.equal(rolled.meninggal, 2);
  });
});

describe("simpanMengungsiKeDampak (A1)", () => {
  it("kaji di tanggal baru membawa snapshot sebelumnya, bukan menolkannya", async () => {
    const db: Db = {
      kejadian_dampak: [
        {
          id: "d1", kejadian_id: K, tanggal: "2026-12-01", created_at: "2026-12-01T05:00:00Z",
          created_by: "u-lama", meninggal: 3, hilang: 1, rumah_rb: 40, mengungsi: 10,
          korban_terpilah: {}, kerugian_rinci: {},
        },
      ],
    };
    await simpanMengungsiKeDampak(fakeSupabase(db), {
      kejadianId: K, tanggal: "2026-12-02", mengungsiUmur: mengungsiEnamJiwa(), userId: "u-baru",
    });
    const baru = db.kejadian_dampak.find((r) => r.tanggal === "2026-12-02");
    assert.ok(baru, "snapshot tanggal baru dibuat");
    assert.equal(baru.meninggal, 3);
    assert.equal(baru.hilang, 1);
    assert.equal(baru.rumah_rb, 40);
    assert.equal(baru.mengungsi, 6, "mengungsi mengikuti total kaji");
    assert.equal(baru.created_by, "u-baru");
    assert.notEqual(baru.id, "d1");
  });

  it("kaji di tanggal yang sudah punya snapshot tidak menolkan korban jiwa skalar", async () => {
    const db: Db = {
      kejadian_dampak: [
        { id: "d1", kejadian_id: K, tanggal: "2026-12-02", created_at: "2026-12-02T05:00:00Z",
          meninggal: 3, hilang: 0, menderita: 5, mengungsi: 0, korban_terpilah: {} },
      ],
    };
    await simpanMengungsiKeDampak(fakeSupabase(db), {
      kejadianId: K, tanggal: "2026-12-02", mengungsiUmur: mengungsiEnamJiwa(), userId: "u",
    });
    assert.equal(db.kejadian_dampak.length, 1);
    assert.equal(db.kejadian_dampak[0].meninggal, 3);
    assert.equal(db.kejadian_dampak[0].menderita, 5);
    assert.equal(db.kejadian_dampak[0].mengungsi, 6);
  });
});

describe("recomputeIsBencana (B-P1-02, B15)", () => {
  it("entri susulan untuk tanggal lampau tidak menentukan status bencana", async () => {
    const db: Db = {
      kejadian_operasi: [{ id: K, status_darurat: false, permintaan_bantuan_nasional: false, is_bencana: true }],
      kejadian_dampak: [
        { id: "d2", kejadian_id: K, tanggal: "2026-12-02", created_at: "2026-12-02T05:00:00Z", meninggal: 3 },
        { id: "d1", kejadian_id: K, tanggal: "2026-12-01", created_at: "2026-12-03T05:00:00Z", meninggal: 0 },
      ],
    };
    assert.equal(await recomputeIsBencana(fakeSupabase(db), K), true);
    assert.equal(db.kejadian_operasi[0].is_bencana, true);
  });

  it("dua entri di tanggal yang sama: yang terakhir dibuat yang dipakai", async () => {
    const db: Db = {
      kejadian_operasi: [{ id: K, status_darurat: false, permintaan_bantuan_nasional: false, is_bencana: true }],
      kejadian_dampak: [
        { id: "a", kejadian_id: K, tanggal: "2026-12-02", created_at: "2026-12-02T05:00:00Z", meninggal: 3 },
        { id: "b", kejadian_id: K, tanggal: "2026-12-02", created_at: "2026-12-02T09:00:00Z", meninggal: 0 },
      ],
    };
    assert.equal(await recomputeIsBencana(fakeSupabase(db), K), false);
  });
});

describe("rute yang mengubah ambang bencana memanggil hitung ulang", () => {
  const baca = (p: string) => readFileSync(p, "utf8");

  it("PATCH kejadian menghitung ulang is_bencana saat status darurat berubah (B-P1-03)", () => {
    const src = baca("src/app/api/sik/kejadian/[id]/route.ts");
    assert.match(src, /"status_darurat" in header/);
    assert.match(src, /recomputeIsBencana\(auth\.supabase, params\.id\)/);
  });

  it("verifikasi laporan membuat kejadian dengan is_bencana false (B-P1-01)", () => {
    assert.match(baca("src/app/api/sik/verifikasi/route.ts"), /is_bencana: false/);
  });

  it("POST dampak dan kaji pengungsian memakai dampak terbaru, bukan baris yang baru masuk", () => {
    assert.match(baca("src/app/api/sik/kejadian/[id]/dampak/route.ts"), /recomputeIsBencana\(auth\.supabase, params\.id\)/);
    const kaji = baca("src/app/api/sik/kejadian/[id]/pengungsian-kaji/route.ts");
    assert.match(kaji, /simpanMengungsiKeDampak/);
    assert.match(kaji, /recomputeIsBencana\(auth\.supabase, params\.id\)/);
  });
});
