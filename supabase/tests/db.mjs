// Harness tes basis data: membuat database kosong, memasang stub Supabase,
// menjalankan seluruh supabase/migrations, lalu menyediakan helper persona.
//
// Butuh Postgres 15+ (produksi memakai 17). Alamat diambil dari DATABASE_URL_TEST,
// misalnya postgres://postgres:postgres@localhost:5432/postgres. Akun itu harus
// boleh CREATE DATABASE dan CREATE ROLE. Tanpa variabel itu tes dilewati, kecuali di CI.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const here = path.dirname(fileURLToPath(import.meta.url));
const migrasiDir = path.resolve(here, "../migrations");

export const DATABASE_URL_TEST = process.env.DATABASE_URL_TEST ?? "";
export const lewati = DATABASE_URL_TEST || process.env.CI
  ? false
  : "DATABASE_URL_TEST belum diisi; tes basis data dilewati";

/** Ekstensi yang tidak ada di Postgres polos; stub-supabase.sql menyediakan pengganti. */
const EKSTENSI_STUB = /^\s*create\s+extension\s+if\s+not\s+exists\s+(pg_net|pg_cron)\b[^;]*;/gim;

export function daftarMigrasi() {
  return fs
    .readdirSync(migrasiDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
}

function urlDenganDatabase(url, nama) {
  const u = new URL(url);
  u.pathname = `/${nama}`;
  return u.toString();
}

/**
 * Membuat database baru berisi skema hasil migrasi.
 * @returns {Promise<{ pool: pg.Pool, tutup: () => Promise<void> }>}
 */
export async function siapkanDatabase() {
  const nama = `aceh_tangguh_uji_${process.pid}_${Date.now()}`;
  const admin = new pg.Client({ connectionString: DATABASE_URL_TEST });
  await admin.connect();
  await admin.query(`create database ${nama}`);
  await admin.end();

  const pool = new pg.Pool({ connectionString: urlDenganDatabase(DATABASE_URL_TEST, nama), max: 4 });
  const klien = await pool.connect();
  try {
    await klien.query(fs.readFileSync(path.join(here, "stub-supabase.sql"), "utf8"));
    for (const berkas of daftarMigrasi()) {
      const sql = fs.readFileSync(path.join(migrasiDir, berkas), "utf8").replace(EKSTENSI_STUB, "");
      try {
        await klien.query("begin");
        await klien.query(sql);
        await klien.query("commit");
      } catch (err) {
        await klien.query("rollback");
        throw new Error(`Migrasi ${berkas} gagal: ${err.message}`);
      }
    }
  } finally {
    klien.release();
  }

  return {
    pool,
    async tutup() {
      await pool.end();
      const a = new pg.Client({ connectionString: DATABASE_URL_TEST });
      await a.connect();
      await a.query(`drop database if exists ${nama} with (force)`);
      await a.end();
    },
  };
}

/**
 * Persona uji. `uid` null berarti pengunjung anonim (peran anon).
 * Profil dimasukkan ke admin_profiles oleh isiData().
 */
export const PERSONA = {
  anon: { uid: null },
  warga: { uid: "00000000-0000-4000-8000-000000000010" }, // login tanpa profil staf
  super_admin: { uid: "00000000-0000-4000-8000-000000000001", role: "super_admin" },
  admin_provinsi: { uid: "00000000-0000-4000-8000-000000000002", role: "admin_provinsi" },
  kab_besar: {
    uid: "00000000-0000-4000-8000-000000000003",
    role: "admin_kabkota",
    kode_kabupaten: "1106",
    kabupaten: "Aceh Besar",
  },
  kab_selatan: {
    uid: "00000000-0000-4000-8000-000000000004",
    role: "admin_kabkota",
    kode_kabupaten: "1101",
    kabupaten: "Aceh Selatan",
  },
  admin_desa: {
    uid: "00000000-0000-4000-8000-000000000005",
    role: "admin_desa",
    kode_kabupaten: "1106",
    kabupaten: "Aceh Besar",
    kode_desa_kelurahan: "1106012001",
  },
  penilai_pkd: { uid: "00000000-0000-4000-8000-000000000006", role: "penilai_pkd" },
  admin_rr: { uid: "00000000-0000-4000-8000-000000000007", role: "admin_rr" },
};

/**
 * Menjalankan fn sebagai persona di dalam transaksi yang selalu di-rollback,
 * meniru cara PostgREST menyetel peran dan klaim JWT.
 * fn menerima `q(sql, params)` dan `coba(sql, params)`; coba() mengembalikan
 * { ok, rows, rowCount, code, message } tanpa melempar galat.
 */
export async function sebagai(pool, persona, fn) {
  const p = typeof persona === "string" ? PERSONA[persona] : persona;
  const klien = await pool.connect();
  try {
    await klien.query("begin");
    const peran = p.uid ? "authenticated" : "anon";
    const klaim = p.uid ? { sub: p.uid, role: peran } : { role: peran };
    await klien.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(klaim)]);
    await klien.query(`set local role ${peran}`);
    let n = 0;
    const q = (sql, params) => klien.query(sql, params);
    const coba = async (sql, params) => {
      const sp = `sp_${n++}`;
      await klien.query(`savepoint ${sp}`);
      try {
        const r = await klien.query(sql, params);
        await klien.query(`release savepoint ${sp}`);
        return { ok: true, rows: r.rows, rowCount: r.rowCount };
      } catch (err) {
        await klien.query(`rollback to savepoint ${sp}`);
        return { ok: false, code: err.code, message: err.message, rows: [], rowCount: 0 };
      }
    };
    return await fn({ q, coba });
  } finally {
    await klien.query("rollback").catch(() => {});
    klien.release();
  }
}

/** Kode galat Postgres untuk penolakan RLS atau hak akses. */
export const DITOLAK = "42501";
