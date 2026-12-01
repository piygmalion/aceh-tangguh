// Pengganti supabase-js di memori untuk tes route. Tanpa RLS: aturan akses
// basis data diuji terpisah di supabase/tests. Cukup lengkap untuk rantai
// kueri yang dipakai route; metode yang belum didukung melempar galat supaya
// tes tidak diam-diam lulus.

export type Baris = Record<string, unknown>;
export type Db = Record<string, Baris[]>;
export type GalatPalsu = { message: string; code?: string };
type Hasil = { data: unknown; error: GalatPalsu | null; count?: number | null };

/** Satu operasi yang dijalankan. `galat` terisi bila operasi itu mengembalikan galat. */
export type Panggilan = { jenis: string; args: unknown[]; galat?: GalatPalsu };

export type OpsiPalsu = {
  /** Kolom unik per tabel; insert yang bentrok mengembalikan galat 23505. */
  unik?: Record<string, string[][]>;
  /** Galat paksa per tabel dan operasi, misalnya { "admin_profiles:insert": {...} }. */
  galat?: Record<string, GalatPalsu>;
  /** Penangan RPC. */
  rpc?: Record<string, (args: Record<string, unknown>) => Hasil | Promise<Hasil>>;
  /**
   * Kolom per tabel (src/test/skema-kolom.json, dibuat dari migrasi oleh npm run test:db).
   * Bila diisi, kolom atau tabel yang tidak ada menghasilkan galat 42703/42P01 seperti PostgREST.
   */
  skema?: Record<string, string[]>;
  /** Kolom kunci utama per tabel (src/test/kunci-utama.json); dipakai upsert tanpa onConflict. */
  kunciUtama?: Record<string, string[]>;
};

/** Memecah daftar kolom select tingkat atas, melewati relasi tertanam "x(...)". */
function kolomSelect(daftar: string): string[] {
  const hasil: string[] = [];
  let kedalaman = 0;
  let kini = "";
  for (const ch of daftar) {
    if (ch === "(") kedalaman++;
    if (ch === ")") kedalaman--;
    if (ch === "," && kedalaman === 0) {
      hasil.push(kini);
      kini = "";
    } else kini += ch;
  }
  hasil.push(kini);
  return hasil
    .map((x) => x.trim())
    .filter((x) => x && x !== "*" && !x.includes("(") && x !== "count")
    .map((x) => (x.includes(":") ? x.split(":").pop()! : x).split("::")[0].split("->")[0].trim());
}

let urut = 0;
export const uuidUji = () => `00000000-0000-4000-9000-${String(++urut).padStart(12, "0")}`;

function cocokPola(nilai: unknown, pola: string, abaikanKapital: boolean): boolean {
  const re = new RegExp(
    "^" + pola.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".") + "$",
    abaikanKapital ? "i" : "",
  );
  return re.test(String(nilai ?? ""));
}

function banding(a: unknown, b: unknown): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a ?? "").localeCompare(String(b ?? ""));
}

export class KueriPalsu {
  private saring: Array<(r: Baris) => boolean> = [];
  private op: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private muatan: Baris[] = [];
  private tambal: Baris = {};
  private konflik: string[] = ["id"];
  private abaikanDuplikat = false;
  private urutan: Array<[string, boolean]> = [];
  private batas: number | null = null;
  private rentang: [number, number] | null = null;
  private mode: "banyak" | "single" | "maybe" = "banyak";
  private hitung = false;
  private kepalaSaja = false;
  private galatSkema: GalatPalsu | null = null;

  constructor(
    private db: Db,
    private tabel: string,
    private opsi: OpsiPalsu,
    private catat: (p: Panggilan) => void,
  ) {
    const skema = this.opsi.skema;
    if (skema && !(tabel in skema)) {
      this.galatSkema = { code: "42P01", message: `relation "public.${tabel}" does not exist` };
    }
  }

  /** Mencatat galat bila kolom tidak ada di skema (hanya galat pertama yang dipakai). */
  private cek(...kolom: string[]) {
    const daftar = this.opsi.skema?.[this.tabel];
    if (!daftar || this.galatSkema) return;
    const asing = kolom.find((k) => !daftar.includes(k.split("->")[0]));
    if (asing) this.galatSkema = { code: "42703", message: `column ${this.tabel}.${asing} does not exist` };
  }

  select(kolom?: string, o?: { count?: string; head?: boolean }) {
    if (kolom) this.cek(...kolomSelect(kolom));
    if (o?.count) this.hitung = true;
    if (o?.head) this.kepalaSaja = true;
    return this;
  }
  eq(c: string, v: unknown) { this.cek(c); this.saring.push((r) => r[c] === v); return this; }
  neq(c: string, v: unknown) { this.cek(c); this.saring.push((r) => r[c] !== v); return this; }
  is(c: string, v: unknown) { this.cek(c); this.saring.push((r) => (r[c] ?? null) === v); return this; }
  in(c: string, vs: unknown[]) { this.cek(c); this.saring.push((r) => vs.includes(r[c])); return this; }
  gt(c: string, v: unknown) { this.cek(c); this.saring.push((r) => banding(r[c], v) > 0); return this; }
  gte(c: string, v: unknown) { this.cek(c); this.saring.push((r) => banding(r[c], v) >= 0); return this; }
  lt(c: string, v: unknown) { this.cek(c); this.saring.push((r) => banding(r[c], v) < 0); return this; }
  lte(c: string, v: unknown) { this.cek(c); this.saring.push((r) => banding(r[c], v) <= 0); return this; }
  like(c: string, p: string) { this.cek(c); this.saring.push((r) => cocokPola(r[c], p, false)); return this; }
  ilike(c: string, p: string) { this.cek(c); this.saring.push((r) => cocokPola(r[c], p, true)); return this; }
  not(c: string, op: string, v: unknown) {
    this.cek(c);
    if (op === "is") this.saring.push((r) => (r[c] ?? null) !== v);
    else if (op === "eq") this.saring.push((r) => r[c] !== v);
    else throw new Error(`supabase-palsu: not(${op}) belum didukung`);
    return this;
  }
  or(ekspresi: string) {
    // Mendukung bentuk "a.eq.x,b.ilike.%y%" (tanpa kurung bersarang).
    const bagian = ekspresi.split(",").map((s) => {
      const [kolom, op, ...sisa] = s.split(".");
      const nilai = sisa.join(".").replace(/^"(.*)"$/, "$1");
      this.cek(kolom);
      return (r: Baris) => {
        if (op === "eq") return String(r[kolom] ?? "") === nilai;
        if (op === "ilike") return cocokPola(r[kolom], nilai.replace(/\*/g, "%"), true);
        if (op === "is") return (r[kolom] ?? null) === (nilai === "null" ? null : nilai);
        if (op === "lt") return r[kolom] != null && String(r[kolom]) < nilai;
        throw new Error(`supabase-palsu: or(${op}) belum didukung`);
      };
    });
    this.saring.push((r) => bagian.some((f) => f(r)));
    return this;
  }
  order(c: string, o?: { ascending?: boolean }) { this.cek(c); this.urutan.push([c, o?.ascending !== false]); return this; }
  limit(n: number) { this.batas = n; return this; }
  range(a: number, b: number) { this.rentang = [a, b]; return this; }
  insert(rows: Baris | Baris[]) {
    this.op = "insert";
    this.muatan = Array.isArray(rows) ? rows : [rows];
    this.muatan.forEach((r) => this.cek(...Object.keys(r)));
    return this;
  }
  upsert(rows: Baris | Baris[], o?: { onConflict?: string; ignoreDuplicates?: boolean }) {
    this.op = "upsert";
    this.muatan = Array.isArray(rows) ? rows : [rows];
    // Tanpa onConflict, PostgREST memakai kunci utama tabel.
    this.konflik = o?.onConflict
      ? o.onConflict.split(",").map((s) => s.trim())
      : (this.opsi.kunciUtama?.[this.tabel] ?? ["id"]);
    this.abaikanDuplikat = Boolean(o?.ignoreDuplicates);
    this.muatan.forEach((r) => this.cek(...Object.keys(r)));
    this.cek(...this.konflik);
    return this;
  }
  update(p: Baris) { this.op = "update"; this.tambal = p; this.cek(...Object.keys(p)); return this; }
  delete() { this.op = "delete"; return this; }
  single() { this.mode = "single"; return this; }
  maybeSingle() { this.mode = "maybe"; return this; }
  abortSignal() { return this; }

  private bentrok(t: Baris[], baru: Baris, kecuali?: Baris): boolean {
    for (const kunci of this.opsi.unik?.[this.tabel] ?? []) {
      if (t.some((x) => x !== kecuali && kunci.every((k) => x[k] !== undefined && x[k] === baru[k]))) return true;
    }
    return false;
  }

  private jalankan(): Hasil {
    const catatan: Panggilan = { jenis: `${this.tabel}:${this.op}`, args: this.op === "update" ? [this.tambal] : this.muatan };
    this.catat(catatan);
    const galat = this.galatSkema ?? this.opsi.galat?.[`${this.tabel}:${this.op}`];
    if (galat) {
      catatan.galat = galat;
      return { data: null, error: galat };
    }

    this.db[this.tabel] ??= [];
    const t = this.db[this.tabel];
    let keluar: Baris[];

    if (this.op === "insert") {
      keluar = [];
      for (const r of this.muatan) {
        const baru = { id: uuidUji(), created_at: new Date().toISOString(), ...r };
        if (this.bentrok(t, baru)) {
          return { data: null, error: { code: "23505", message: `duplicate key value violates unique constraint on ${this.tabel}` } };
        }
        keluar.push(baru);
      }
      t.push(...keluar);
    } else if (this.op === "upsert") {
      keluar = [];
      for (const r of this.muatan) {
        const kena = t.find((x) => this.konflik.every((k) => x[k] === r[k]));
        if (kena) {
          if (!this.abaikanDuplikat) Object.assign(kena, r);
          keluar.push(kena);
        } else {
          const baru = { id: uuidUji(), created_at: new Date().toISOString(), ...r };
          t.push(baru);
          keluar.push(baru);
        }
      }
    } else {
      keluar = t.filter((r) => this.saring.every((f) => f(r)));
      if (this.op === "update") keluar.forEach((r) => Object.assign(r, this.tambal));
      if (this.op === "delete") this.db[this.tabel] = t.filter((r) => !keluar.includes(r));
    }

    for (const [c, naik] of [...this.urutan].reverse()) {
      keluar = [...keluar].sort((a, b) => banding(a[c], b[c]) * (naik ? 1 : -1));
    }
    const total = keluar.length;
    if (this.rentang) keluar = keluar.slice(this.rentang[0], this.rentang[1] + 1);
    if (this.batas != null) keluar = keluar.slice(0, this.batas);

    const count = this.hitung ? total : null;
    if (this.kepalaSaja) return { data: null, error: null, count };
    if (this.mode === "banyak") return { data: keluar.map((r) => ({ ...r })), error: null, count };
    if (keluar.length > 1) return { data: null, error: { code: "PGRST116", message: "multiple rows" } };
    if (keluar.length === 0 && this.mode === "single") {
      return { data: null, error: { code: "PGRST116", message: "no rows" } };
    }
    return { data: keluar[0] ? { ...keluar[0] } : null, error: null, count };
  }

  then<T, E = never>(
    ok: (v: Hasil) => T | PromiseLike<T>,
    gagal?: (e: unknown) => E | PromiseLike<E>,
  ): Promise<T | E> {
    try {
      return Promise.resolve(ok(this.jalankan()));
    } catch (e) {
      return gagal ? Promise.resolve(gagal(e)) : Promise.reject(e);
    }
  }
}

export type PenggunaUji = { id: string; email?: string | null } | null;

/** Klien Supabase palsu. `panggilan` mencatat setiap operasi untuk diperiksa tes. */
export function supabasePalsu(db: Db, opsi: OpsiPalsu = {}, pengguna: () => PenggunaUji = () => null) {
  const panggilan: Panggilan[] = [];
  const catat = (p: Panggilan) => panggilan.push(p);
  const authAdmin = new Proxy(
    {} as Record<string, (...args: unknown[]) => Promise<unknown>>,
    {
      get(_t, nama: string) {
        return async (...args: unknown[]) => {
          catat({ jenis: `auth.admin.${nama}`, args });
          const penangan = opsi.rpc?.[`auth.admin.${nama}`];
          if (penangan) return penangan((args[0] ?? {}) as Record<string, unknown>);
          return { data: { user: null, users: [] }, error: null };
        };
      },
    },
  );
  const storageBucket = (bucket: string) =>
    new Proxy(
      {} as Record<string, (...args: unknown[]) => Promise<unknown>>,
      {
        get(_t, nama: string) {
          return async (...args: unknown[]) => {
            catat({ jenis: `storage.${bucket}.${nama}`, args });
            const penangan = opsi.rpc?.[`storage.${nama}`];
            if (penangan) return penangan({ bucket, args });
            return { data: { path: args[0], signedUrl: `https://uji.invalid/${String(args[0])}` }, error: null };
          };
        },
      },
    );

  return {
    panggilan,
    from(tabel: string) {
      return new KueriPalsu(db, tabel, opsi, catat);
    },
    async rpc(nama: string, args: Record<string, unknown> = {}) {
      catat({ jenis: `rpc.${nama}`, args: [args] });
      const penangan = opsi.rpc?.[nama];
      if (!penangan) throw new Error(`supabase-palsu: rpc ${nama} belum diberi penangan`);
      return penangan(args);
    },
    auth: {
      async getUser() {
        const u = pengguna();
        return { data: { user: u }, error: u ? null : { message: "not signed in" } };
      },
      admin: authAdmin,
    },
    storage: { from: storageBucket },
  };
}

export type SupabasePalsu = ReturnType<typeof supabasePalsu>;
