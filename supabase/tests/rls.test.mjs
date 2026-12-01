// Tes RLS dan RPC terhadap skema hasil supabase/migrations.
// Jalankan: DATABASE_URL_TEST=postgres://... npm run test:db
// Perbarui snapshot kebijakan setelah perubahan yang disengaja:
//   PERBARUI_SNAPSHOT=1 DATABASE_URL_TEST=... npm run test:db

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { DITOLAK, lewati, sebagai, siapkanDatabase } from "./db.mjs";
import { ID, isiData } from "./seed.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const SNAPSHOT = path.join(here, "snapshot-kebijakan.txt");
// Daftar kolom per tabel/view; dipakai supabase-palsu di tes route untuk menolak kolom yang tidak ada.
const SKEMA_KOLOM = path.resolve(here, "../../src/test/skema-kolom.json");
// Kunci utama per tabel; supabase-palsu memakainya untuk upsert tanpa onConflict (seperti PostgREST).
const KUNCI_UTAMA = path.resolve(here, "../../src/test/kunci-utama.json");

/**
 * Kelas akses setiap tabel public. Tabel baru WAJIB ditambahkan di sini;
 * tes gagal bila ada tabel yang belum diklasifikasikan.
 * - publik:   anon boleh membaca sebagian baris (ada kebijakan SELECT untuk anon).
 * - staf:     hanya pengguna login; tidak ada kebijakan baca untuk anon.
 * - tertutup: tanpa kebijakan sama sekali; hanya service_role (server) yang bisa.
 */
const KELAS = {
  area_feature_meta: "publik",
  daily_briefs: "publik",
  data_documents: "publik",
  disabilitas_agregat: "publik",
  hazard_status: "publik",
  instansi: "publik",
  irbi_documents: "publik",
  jenis_bencana: "publik",
  kejadian_bencana: "publik",
  kejadian_dampak: "publik",
  kejadian_lokasi: "publik",
  kejadian_operasi: "publik",
  krb_dokumen: "publik",
  krb_jenis_bahaya: "publik",
  krb_kabupaten: "publik",
  krb_kawasan: "publik",
  krb_wilayah: "publik",
  laporan_kejadian: "publik",
  laporan_penanganan: "publik",
  live_stats: "publik",
  map_layers: "publik",
  maritime_forecast_cache: "publik",
  maritime_warning_cache: "publik",
  marker_features: "publik",
  mitra_halaman: "publik",
  nama_kejadian: "publik",
  nomor_penting: "publik",
  overlay_live_features: "publik",
  overlay_live_refresh: "publik",
  overlay_static_features: "publik",
  panduan_faq: "publik",
  pelatihan: "publik",
  pkd_indikator: "publik",
  pkd_komponen: "publik",
  pkd_pertanyaan: "publik",
  pkd_tahun: "publik",
  pkd_tugas: "publik",
  profil_desa: "publik",
  publikasi: "publik",
  publikasi_kegiatan: "publik",
  publikasi_meta: "publik",
  rehab_kebutuhan: "publik",
  rehab_monitoring: "publik",
  reports: "publik",
  tempat_pengungsian: "publik",
  weather_forecasts: "publik",
  weather_inovasi_snapshot: "publik",

  admin_profiles: "staf",
  admin_role_modules: "staf",
  anggaran_analisis: "staf",
  anggaran_kegiatan: "staf",
  destana_aktivitas: "staf",
  destana_si: "staf",
  distribusi_kebutuhan: "staf",
  distribusi_peralatan: "staf",
  distribusi_personil: "staf",
  kebutuhan_dasar: "staf",
  kejadian_korban: "staf",
  kerusakan_aset: "staf",
  laporan_pelapor: "staf",
  notifikasi_wa: "staf",
  overlay_calon_kejadian: "staf",
  panduan_unknown: "staf",
  pengungsi_terpilah: "staf",
  pengungsian_kaji: "staf",
  peralatan: "staf",
  permintaan_pelatihan: "staf",
  personil: "staf",
  pkd_jawaban: "staf",
  r3p_summary: "staf",
  rehab_penerima: "staf",
  sdb_jadwal_kirim: "staf",
  sdb_katalog: "staf",
  sdb_validasi: "staf",
  tilikan_kerusakan_infra: "staf",

  daily_brief_message_logs: "tertutup",
  daily_brief_subscribers: "tertutup",
  rate_limit_hit: "tertutup",
};

/** RPC yang hanya boleh dipanggil server (service_role), bukan browser. */
const RPC_KHUSUS_SERVER = [
  "simpan_laporan(text, jsonb, jsonb)",
  "upsert_marker_features(jsonb)",
  "purge_expired_overlay_rows()",
  "rate_limit_hit(text, integer, integer)",
  "next_laporan_nomor(text)",
];

describe("RLS dan RPC Supabase", { skip: lewati }, () => {
  /** @type {import("pg").Pool} */
  let pool;
  let tutup;
  let tabel = [];

  before(async () => {
    ({ pool, tutup } = await siapkanDatabase());
    await isiData(pool);
    const r = await pool.query(
      `select c.relname, c.relrowsecurity,
              (select count(*)::int from pg_policy p where p.polrelid = c.oid) as jumlah_kebijakan
         from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind in ('r', 'p')
        order by c.relname`,
    );
    tabel = r.rows;
  });

  after(async () => {
    await tutup?.();
  });

  describe("struktur", () => {
    it("setiap tabel public memakai RLS", () => {
      const tanpa = tabel.filter((t) => !t.relrowsecurity).map((t) => t.relname);
      assert.deepEqual(tanpa, []);
    });

    it("setiap tabel public sudah diklasifikasikan di KELAS", () => {
      const nama = tabel.map((t) => t.relname);
      const baru = nama.filter((n) => !(n in KELAS));
      const hilang = Object.keys(KELAS).filter((n) => !nama.includes(n));
      assert.deepEqual({ baru, hilang }, { baru: [], hilang: [] });
    });

    it("kelas tabel sesuai kebijakannya", async () => {
      const r = await pool.query(
        `select tablename,
                bool_or(cmd in ('SELECT', 'ALL') and ('anon' = any(roles) or 'public' = any(roles))) as anon_baca
           from pg_policies where schemaname = 'public' group by tablename`,
      );
      const anonBaca = new Map(r.rows.map((x) => [x.tablename, x.anon_baca]));
      const salah = [];
      for (const t of tabel) {
        const kelas = KELAS[t.relname];
        const nyata =
          t.jumlah_kebijakan === 0 ? "tertutup" : anonBaca.get(t.relname) ? "publik" : "staf";
        if (kelas && kelas !== nyata) salah.push(`${t.relname}: KELAS=${kelas}, kebijakan=${nyata}`);
      }
      assert.deepEqual(salah, []);
    });

    it("kolom terenkripsi atau ter-hash tidak ada di tabel publik", async () => {
      const r = await pool.query(
        `select table_name, column_name from information_schema.columns
          where table_schema = 'public' and (column_name like '%\\_enc' or column_name like '%\\_hash')`,
      );
      const bocor = r.rows
        .filter((x) => KELAS[x.table_name] === "publik")
        .map((x) => `${x.table_name}.${x.column_name}`);
      assert.deepEqual(bocor, []);
    });

    it("tidak ada kebijakan tulis untuk anon atau public", async () => {
      const r = await pool.query(
        `select tablename || '.' || policyname as k from pg_policies
          where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
            and ('anon' = any(roles) or 'public' = any(roles))
          order by 1`,
      );
      assert.deepEqual(r.rows.map((x) => x.k), []);
    });

    it("fungsi SECURITY DEFINER memasang search_path", async () => {
      const r = await pool.query(
        `select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.prosecdef
            and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')`,
      );
      assert.deepEqual(r.rows.map((x) => x.proname), []);
    });

    it("snapshot kebijakan sama dengan supabase/tests/snapshot-kebijakan.txt", async () => {
      const r = await pool.query(
        `select tablename, policyname, cmd, array_to_string(roles, ',') as roles,
                coalesce(qual, '-') as qual, coalesce(with_check, '-') as with_check
           from pg_policies where schemaname in ('public', 'storage')
          order by tablename, policyname`,
      );
      const teks =
        "# Dibuat oleh supabase/tests/rls.test.mjs. Jangan sunting tangan; jalankan PERBARUI_SNAPSHOT=1 npm run test:db.\n" +
        r.rows
          .map((x) =>
            [`${x.tablename}.${x.policyname} [${x.cmd}] -> ${x.roles}`, `  using: ${x.qual}`, `  check: ${x.with_check}`]
              .join("\n")
              .replace(/\s+\n/g, "\n"),
          )
          .join("\n") +
        "\n";
      if (process.env.PERBARUI_SNAPSHOT === "1") {
        fs.writeFileSync(SNAPSHOT, teks);
        return;
      }
      const lama = fs.existsSync(SNAPSHOT) ? fs.readFileSync(SNAPSHOT, "utf8") : "";
      assert.equal(
        teks,
        lama,
        "Kebijakan RLS berubah. Bila disengaja, jalankan PERBARUI_SNAPSHOT=1 npm run test:db dan commit snapshot-nya.",
      );
    });
    it("skema kolom sama dengan src/test/skema-kolom.json", async () => {
      const r = await pool.query(
        `select c.table_name, json_agg(c.column_name order by c.column_name) as kolom
           from information_schema.columns c
           join pg_class k on k.relname = c.table_name
           join pg_namespace n on n.oid = k.relnamespace and n.nspname = c.table_schema
          where c.table_schema = 'public' and k.relkind in ('r', 'p', 'v')
          group by c.table_name order by c.table_name`,
      );
      const teks = JSON.stringify(Object.fromEntries(r.rows.map((x) => [x.table_name, x.kolom])), null, 1) + "\n";
      if (process.env.PERBARUI_SNAPSHOT === "1") {
        fs.writeFileSync(SKEMA_KOLOM, teks);
        return;
      }
      const lama = fs.existsSync(SKEMA_KOLOM) ? fs.readFileSync(SKEMA_KOLOM, "utf8") : "";
      assert.equal(teks, lama, "Skema berubah. Jalankan PERBARUI_SNAPSHOT=1 npm run test:db dan commit src/test/skema-kolom.json.");
    });
    it("kunci utama sama dengan src/test/kunci-utama.json", async () => {
      const r = await pool.query(
        `select k.relname as tabel, json_agg(a.attname order by array_position(i.indkey::int2[], a.attnum)) as kolom
           from pg_index i
           join pg_class k on k.oid = i.indrelid
           join pg_namespace n on n.oid = k.relnamespace and n.nspname = 'public'
           join pg_attribute a on a.attrelid = k.oid and a.attnum = any(i.indkey)
          where i.indisprimary
          group by k.relname order by k.relname`,
      );
      const teks = `{\n${r.rows.map((x) => ` ${JSON.stringify(x.tabel)}: ${JSON.stringify(x.kolom)}`).join(",\n")}\n}\n`;
      if (process.env.PERBARUI_SNAPSHOT === "1") {
        fs.writeFileSync(KUNCI_UTAMA, teks);
        return;
      }
      const lama = fs.existsSync(KUNCI_UTAMA) ? fs.readFileSync(KUNCI_UTAMA, "utf8") : "";
      assert.equal(teks, lama, "Kunci utama berubah. Jalankan PERBARUI_SNAPSHOT=1 npm run test:db dan commit src/test/kunci-utama.json.");
    });
  });

  describe("pengunjung anonim dan warga login", () => {
    for (const persona of ["anon", "warga"]) {
      it(`${persona} tidak bisa INSERT ke tabel mana pun`, async () => {
        const lolos = [];
        await sebagai(pool, persona, async ({ coba }) => {
          for (const t of tabel) {
            const r = await coba(`insert into public.${t.relname} default values`);
            if (r.ok || r.code !== DITOLAK) lolos.push(`${t.relname}: ${r.ok ? "berhasil" : r.code}`);
          }
        });
        assert.deepEqual(lolos, []);
      });

      it(`${persona} tidak bisa UPDATE atau DELETE data contoh`, async () => {
        await sebagai(pool, persona, async ({ coba }) => {
          for (const [t, id] of [
            ["kejadian_operasi", ID.kejadianBesar],
            ["laporan_kejadian", ID.laporanBanda],
            ["pkd_tahun", ID.tahun],
            ["nomor_penting", ID.nomorBesar],
            ["reports", ID.reportTerbit],
          ]) {
            const u = await coba(`update public.${t} set id = id where id = $1`, [id]);
            assert.equal(u.rowCount, 0, `UPDATE ${t}`);
            const d = await coba(`delete from public.${t} where id = $1`, [id]);
            assert.equal(d.rowCount, 0, `DELETE ${t}`);
          }
        });
      });

      it(`${persona} tidak melihat data pribadi`, async () => {
        await sebagai(pool, persona, async ({ coba }) => {
          for (const t of ["laporan_pelapor", "kejadian_korban", "daily_brief_subscribers", "admin_profiles"]) {
            const r = await coba(`select 1 from public.${t}`);
            assert.equal(r.rows.length, 0, t);
          }
        });
      });

      it(`${persona} tidak bisa memanggil RPC khusus server`, async () => {
        await sebagai(pool, persona, async ({ q }) => {
          for (const fn of RPC_KHUSUS_SERVER) {
            const r = await q("select has_function_privilege(current_user, $1::regprocedure, 'execute') as boleh", [
              `public.${fn}`,
            ]);
            assert.equal(r.rows[0].boleh, false, fn);
          }
        });
      });
    }

    it("anon hanya melihat kejadian aktif/selesai, laporan terbit, dan reports terbit", async () => {
      await sebagai(pool, "anon", async ({ q }) => {
        const k = await q("select id from public.kejadian_operasi order by id");
        assert.deepEqual(k.rows.map((x) => x.id), [ID.kejadianBesar, ID.kejadianStatis]);
        const l = await q("select id from public.laporan_kejadian");
        assert.deepEqual(l.rows.map((x) => x.id), [ID.laporanBanda]);
        const r = await q("select id from public.reports");
        assert.deepEqual(r.rows.map((x) => x.id), [ID.reportTerbit]);
        const t = await q("select id from public.pkd_tugas");
        assert.deepEqual(t.rows.map((x) => x.id), [ID.tugasLain]);
      });
    });
  });

  describe("profil staf", () => {
    it("staf hanya melihat baris admin_profiles miliknya", async () => {
      await sebagai(pool, "kab_besar", async ({ q }) => {
        const r = await q("select user_id from public.admin_profiles");
        assert.equal(r.rows.length, 1);
      });
    });

    it("staf tidak bisa menaikkan perannya sendiri", async () => {
      await sebagai(pool, "kab_besar", async ({ coba }) => {
        const r = await coba("update public.admin_profiles set role = 'super_admin'");
        assert.equal(r.rowCount, 0);
      });
    });
  });

  describe("cakupan kabupaten (admin_kabkota)", () => {
    it("kab hanya bisa mengubah kejadian dinamis di kabupatennya", async () => {
      await sebagai(pool, "kab_besar", async ({ coba }) => {
        const sendiri = await coba("update public.kejadian_operasi set kronologi = 'x' where id = $1", [ID.kejadianBesar]);
        assert.equal(sendiri.rowCount, 1);
        const lain = await coba("update public.kejadian_operasi set kronologi = 'x' where id = $1", [ID.kejadianSelatan]);
        assert.equal(lain.rowCount, 0);
        const statis = await coba("update public.kejadian_operasi set kronologi = 'x' where id = $1", [ID.kejadianStatis]);
        assert.equal(statis.rowCount, 0, "data statis hanya untuk walidata");
      });
      await sebagai(pool, "admin_provinsi", async ({ q }) => {
        const r = await q("update public.kejadian_operasi set kronologi = 'x' where id = $1", [ID.kejadianStatis]);
        assert.equal(r.rowCount, 1);
      });
    });

    it("kab tidak bisa memindahkan kejadian ke kabupaten lain", async () => {
      await sebagai(pool, "kab_besar", async ({ coba }) => {
        const r = await coba(
          "update public.kejadian_operasi set kode_kabupaten = '1101', kabupaten = 'Aceh Selatan' where id = $1",
          [ID.kejadianBesar],
        );
        assert.equal(r.code, DITOLAK);
      });
    });

    it("korban hanya bisa ditambah ke kejadian di kabupaten sendiri", async () => {
      await sebagai(pool, "kab_besar", async ({ coba }) => {
        const ok = await coba("insert into public.kejadian_korban (kejadian_id, kondisi) values ($1, 'luka')", [
          ID.kejadianBesar,
        ]);
        assert.equal(ok.ok, true, ok.message);
        const tolak = await coba("insert into public.kejadian_korban (kejadian_id, kondisi) values ($1, 'luka')", [
          ID.kejadianSelatan,
        ]);
        assert.equal(tolak.code, DITOLAK);
      });
    });

    it("moderasi laporan warga dibatasi kabupaten", async () => {
      await sebagai(pool, "kab_besar", async ({ coba }) => {
        const sendiri = await coba("update public.laporan_kejadian set status = 'in_review' where id = $1", [
          ID.laporanBesar,
        ]);
        assert.equal(sendiri.rowCount, 1);
        const lain = await coba("update public.laporan_kejadian set status = 'in_review' where id = $1", [
          ID.laporanBanda,
        ]);
        assert.equal(lain.rowCount, 0);
      });
    });

    it("data pelapor tidak bisa dibaca lewat sesi staf (hanya service role)", async () => {
      // Kebijakan laporan_pelapor_select_staff merujuk laporan_kejadian.pelapor_id, tetapi
      // authenticated tidak punya hak SELECT kolom itu (20260825063427). Akibatnya setiap
      // SELECT staf berakhir "permission denied": gagal tertutup. Aplikasi membaca pelapor
      // lewat service role (src/app/api/admin/laporan/route.ts). Bila kebijakan diperbaiki,
      // ganti tes ini dengan cakupan per kabupaten.
      for (const persona of ["super_admin", "admin_provinsi", "kab_besar", "kab_selatan", "admin_desa", "penilai_pkd", "admin_rr"]) {
        await sebagai(pool, persona, async ({ coba }) => {
          const r = await coba("select id from public.laporan_pelapor");
          assert.ok(!r.ok || r.rows.length === 0, `${persona} membaca ${r.rows.length} pelapor`);
        });
      }
    });

    it("calon kejadian dengan kode bertitik ('11.06') tetap cocok dengan kab 1106", async () => {
      await sebagai(pool, "kab_besar", async ({ q }) => {
        const r = await q("select id from public.overlay_calon_kejadian");
        assert.deepEqual(r.rows.map((x) => x.id), [ID.calonBesar]);
      });
      await sebagai(pool, "admin_desa", async ({ q }) => {
        const r = await q("select id from public.overlay_calon_kejadian");
        assert.deepEqual(r.rows, []);
      });
    });

    it("nomor penting: kab mengelola nomornya sendiri, termasuk bila hanya nama kab yang dikirim", async () => {
      await sebagai(pool, "kab_besar", async ({ coba }) => {
        const sendiri = await coba("update public.nomor_penting set telepon = '112' where id = $1", [ID.nomorBesar]);
        assert.equal(sendiri.rowCount, 1);
        const provinsi = await coba("update public.nomor_penting set telepon = '112' where id = $1", [ID.nomorProvinsi]);
        assert.equal(provinsi.rowCount, 0);
        const namaSaja = await coba(
          "insert into public.nomor_penting (kategori, nama, telepon, kabupaten) values ('posko', 'Posko', '1', 'Aceh Besar')",
        );
        assert.equal(namaSaja.ok, true, namaSaja.message);
        const lain = await coba(
          "insert into public.nomor_penting (kategori, nama, telepon, kode_kabupaten, kabupaten) values ('posko', 'Posko', '1', '1107', 'Pidie')",
        );
        assert.equal(lain.code, DITOLAK);
      });
    });
  });

  describe("validasi SDB", () => {
    it("kab hanya boleh mengajukan untuk kejadian sendiri atas namanya sendiri", async () => {
      await sebagai(pool, "kab_besar", async ({ coba }) => {
        const ok = await coba("insert into public.sdb_validasi (kejadian_id, status) values ($1, 'diajukan')", [
          ID.kejadianBesar,
        ]);
        assert.equal(ok.ok, true, ok.message);
        const terima = await coba("insert into public.sdb_validasi (kejadian_id, status) values ($1, 'diterima')", [
          ID.kejadianBesar,
        ]);
        assert.equal(terima.code, DITOLAK, "menerima hanya untuk walidata");
        const lain = await coba("insert into public.sdb_validasi (kejadian_id, status) values ($1, 'diajukan')", [
          ID.kejadianSelatan,
        ]);
        assert.equal(lain.code, DITOLAK);
        const palsu = await coba(
          "insert into public.sdb_validasi (kejadian_id, status, created_by) values ($1, 'diajukan', $2)",
          [ID.kejadianBesar, "00000000-0000-4000-8000-000000000002"],
        );
        assert.equal(palsu.code, DITOLAK, "created_by orang lain");
      });
      await sebagai(pool, "admin_provinsi", async ({ coba }) => {
        const r = await coba("insert into public.sdb_validasi (kejadian_id, status) values ($1, 'diterima')", [
          ID.kejadianSelatan,
        ]);
        assert.equal(r.ok, true, r.message);
      });
    });
  });

  describe("PKD", () => {
    it("hanya walidata yang bisa menghapus tahun PKD", async () => {
      for (const persona of ["admin_desa", "kab_besar", "penilai_pkd", "admin_rr"]) {
        await sebagai(pool, persona, async ({ coba }) => {
          const r = await coba("delete from public.pkd_tahun where id = $1", [ID.tahun]);
          assert.equal(r.rowCount, 0, persona);
        });
      }
      await sebagai(pool, "admin_provinsi", async ({ q }) => {
        const r = await q("delete from public.pkd_tahun where id = $1", [ID.tahun]);
        assert.equal(r.rowCount, 1);
      });
    });

    it("admin desa hanya boleh mengajukan tugasnya, tidak menilai atau menghapus", async () => {
      await sebagai(pool, "admin_desa", async ({ coba }) => {
        const ajukan = await coba("update public.pkd_tugas set status = 'submitted' where id = $1", [ID.tugasDesa]);
        assert.equal(ajukan.rowCount, 1, ajukan.message);
        const nilai = await coba("update public.pkd_tugas set indeks = 0.9 where id = $1", [ID.tugasDesa]);
        assert.equal(nilai.code, DITOLAK);
        const final = await coba("update public.pkd_tugas set status = 'final' where id = $1", [ID.tugasDesa]);
        assert.equal(final.code, DITOLAK);
        const hapus = await coba("delete from public.pkd_tugas where id = $1", [ID.tugasDesa]);
        assert.equal(hapus.code, DITOLAK);
        const lain = await coba("update public.pkd_tugas set nama_desa = 'x' where id = $1", [ID.tugasLain]);
        assert.equal(lain.rowCount, 0);
      });
    });

    it("penilai boleh memberi indeks", async () => {
      await sebagai(pool, "penilai_pkd", async ({ q }) => {
        const r = await q("update public.pkd_tugas set indeks = 0.9, level = 'utama' where id = $1", [ID.tugasDesa]);
        assert.equal(r.rowCount, 1);
      });
    });
  });
});
