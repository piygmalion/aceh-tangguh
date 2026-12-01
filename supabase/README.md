# Migrasi Supabase

## Aturan nama berkas

Nama berkas di `supabase/migrations/` adalah `<versi>_<nama>.sql`. `<versi>` harus sama persis dengan kolom `version` di `supabase_migrations.schema_migrations` produksi (proyek `whojoxrbcdyotrpolgav`). Integrasi GitHub Supabase menolak repo yang tidak punya berkas untuk setiap versi di produksi (cek "Supabase Preview").

Setiap penerapan lewat MCP `apply_migration` atau dasbor mencatat versi baru berupa waktu penerapan (14 digit). Setelah menerapkan, ganti nama berkas ke versi yang tercatat:

```sql
select version, name from supabase_migrations.schema_migrations order by version desc limit 5;
```

Bila SQL dijalankan lewat SQL Editor tanpa tercatat, catat versinya dengan `insert into supabase_migrations.schema_migrations (version, name, statements) values ('<versi>', '<nama>', '{}')`, memakai versi yang sama dengan nama berkas.

Deploy otomatis integrasi GitHub dimatikan pemilik pada 1 Desember 2026. Migrasi tetap diterapkan manual setelah GO.

## Penyelarasan 1 Desember 2026

Sebelumnya berkas memakai awalan tanggal 8 digit (10 awalan dipakai lebih dari satu berkas), sehingga tidak cocok dengan riwayat produksi.

- Berkas yang sudah diterapkan diganti nama ke versi produksinya. Isinya tidak diubah.
- `sik_operasional` diterapkan dalam 8 versi di produksi. Isi lengkap ada di `20260831133536_sik_operasional.sql`; tujuh versi lain berisi penanda `select 1;`. Begitu juga versi kedua `daily_brief` dan `admin_role_modules` yang diterapkan dua kali.
- `20260823082453_domain_data_tables.sql`, `20260823123120_admin_backend_tables.sql`, dan `20260825111218_null_stale_posko_count.sql` hanya ada di produksi. Isinya diambil dari riwayat produksi.
- Lima berkas sudah berlaku di produksi tanpa tercatat: `upsert_marker_features_body` (greenfield), `overlay_static_seed_from_json` (15 baris sudah ada), `rls_modul_kab`, `permintaan_pelatihan_terbatas`, dan `laporan_media_gc_pg_cron`. Versinya dicatat terpisah oleh pemilik lewat SQL Editor.
- `supabase/arsip-migrasi/` menyimpan dua berkas yang sengaja tidak diterapkan: `20260824_weather_forecasts.sql` (digantikan `20261028030806_weather_forecasts.sql`) dan `20260906_cms_domain_tables.sql` (tabelnya sudah ada; kebijakan tulisnya bertentangan dengan `staff_only_anggaran_rls`).

| Nama lama | Nama baru |
| --- | --- |
| `20260823_init_aceh_tangguh_backend.sql` | `20260823051100_init_aceh_tangguh_backend.sql` |
| `20260823_profil_desa.sql` | `20260823092814_profil_desa_table.sql` |
| `20260825_admin_auth.sql` | `20260823110058_admin_auth.sql` |
| `20260825_laporan_masyarakat.sql` | `20260823121951_laporan_masyarakat.sql` |
| `20260826_laporan_production.sql` | `20260823122008_laporan_production.sql` |
| `20260827_map_layers_live_registry.sql` | `20260823141324_map_layers_live_registry.sql` |
| `20260828_remove_helipad_starlink.sql` | `20260824165538_remove_helipad_starlink.sql` |
| `20260829_map_layers_partisipasi.sql` | `20260824171208_map_layers_partisipasi.sql` |
| `20260830_rename_infra_jembatan.sql` | `20260824171752_rename_infra_jembatan_label.sql` |
| `20260831_publikasi_kegiatan.sql` | `20260824173618_publikasi_kegiatan_table.sql` |
| `20260901_map_layers_fasilitas_umum.sql` | `20260824183706_map_layers_fasilitas_umum.sql` |
| `20260903_map_layers_retire_r3p.sql` | `20260825053112_map_layers_retire_r3p.sql` |
| `20260902_harden_laporan_rls.sql` | `20260825063415_harden_laporan_rls.sql` |
| `20260904_harden_laporan_auth_select.sql` | `20260825063427_harden_laporan_auth_select.sql` |
| `20260905_profil_desa_demografi.sql` | `20260825113335_profil_desa_demografi.sql` |
| `20260907_sik_operasional.sql` | `20260831133536_sik_operasional.sql` |
| `20260908_krb_aceh.sql` | `20260831142634_krb_aceh.sql` |
| `20260908_juklak_pelaporan.sql` | `20260831144754_juklak_pelaporan.sql` |
| `20260909_juklak_celah.sql` | `20260903011519_juklak_celah.sql` |
| `20260910_overlay_layers.sql` | `20260905022211_overlay_layers.sql` |
| `20260911_overlay_static_seed.sql` | `20260905022235_overlay_static_seed.sql` |
| `20260913_overlay_live_ttl.sql` | `20260905022253_overlay_live_ttl.sql` |
| `20260915_overlay_calon_kejadian.sql` | `20260905022300_overlay_calon_kejadian.sql` |
| `20260916_overlay_live_refresh.sql` | `20260905022304_overlay_live_refresh.sql` |
| `20260917_sdb_daerah.sql` | `20260905022331_sdb_daerah.sql` |
| `20260918_destana_dua_instrumen.sql` | `20260905022337_destana_dua_instrumen.sql` |
| `20260912_overlay_prune_non_aceh.sql` | `20260905023210_overlay_prune_non_aceh.sql` |
| `20260914_laporan_pii_is_ops.sql` | `20260905023212_laporan_pii_is_ops.sql` |
| `20260918_panduan_faq_unknown.sql` | `20260905023231_panduan_faq_unknown.sql` |
| `20260919_tmp_profil_sheet_rls.sql` | `20260905034349_tmp_profil_sheet_rls.sql` |
| `20260922_upsert_marker_features_body.sql` | `20260905035000_upsert_marker_features_body.sql` |
| `20260920_revoke_definer_write_rpcs.sql` | `20260905035040_revoke_definer_write_rpcs.sql` |
| `20260921_revoke_next_kejadian_nomor_anon.sql` | `20260905045135_revoke_next_kejadian_nomor_anon.sql` |
| `20260922_retire_tend_points.sql` | `20260905174249_retire_tend_points.sql` |
| `20260924_overlay_static_seed_from_json.sql` | `20260906110800_overlay_static_seed_from_json.sql` |
| `20260924_tilikan_kerusakan_infra.sql` | `20260906110902_tilikan_kerusakan_infra.sql` |
| `20260925_map_layers_enable_r3p.sql` | `20260906110916_map_layers_enable_r3p.sql` |
| `20260926_daily_brief.sql` | `20260907161417_daily_brief.sql` |
| `20260927_admin_role_modules.sql` | `20260907161438_admin_role_modules.sql` |
| `20260928_maritime_warning_cache.sql` | `20260907234453_maritime_warning_cache.sql` |
| `20260929_cms_media.sql` | `20260908182500_cms_media.sql` |
| `20261001_staff_only_anggaran_rls.sql` | `20261001043425_staff_only_anggaran_rls.sql` |
| `20261028_overlay_calon_kode_kemendagri.sql` | `20261028005611_overlay_calon_kode_kemendagri.sql` |
| `20261028_weather_forecasts.sql` | `20261028030806_weather_forecasts.sql` |
| `20261028_weather_forecasts_revoke.sql` | `20261028053740_weather_forecasts_revoke.sql` |
| `20261027_overlay_live_pg_cron.sql` | `20261029080656_overlay_live_pg_cron.sql` |
| `20261029_weather_refresh_cron.sql` | `20261029081708_weather_refresh_cron.sql` |
| `20260921_weather_inovasi_forecasts.sql` | `20261201031302_weather_inovasi_forecasts.sql` |
| `20260923_admin_kabkota_kode_unique.sql` | `20261201031311_admin_kabkota_kode_unique.sql` |
| `20261111_daily_brief_pg_cron.sql` | `20261201045137_daily_brief_pg_cron.sql` |
| `20261201_lock_tmp_staging_rpcs.sql` | `20261201071405_lock_tmp_staging_rpcs.sql` |
| `20261201_rls_modul_kab.sql` | `20261201071500_rls_modul_kab.sql` |
| `20261201_permintaan_pelatihan_terbatas.sql` | `20261201071600_permintaan_pelatihan_terbatas.sql` |
| `20261201_laporan_media_gc_pg_cron.sql` | `20261201071700_laporan_media_gc_pg_cron.sql` |

## Tes RLS dan RPC

`supabase/tests/` menjalankan seluruh migrasi di database kosong, lalu menguji kebijakan RLS dan hak RPC per peran. Stub `stub-supabase.sql` meniru peran API (`anon`, `authenticated`, `service_role`) serta skema `auth`, `storage`, `vault`, `cron`, dan `net`, sehingga cukup Postgres polos (15 atau lebih baru). CI memakai `postgres:17` (job `db-tests`).

```bash
DATABASE_URL_TEST=postgres://postgres:postgres@localhost:5432/postgres npm run test:db
```

Akun di alamat itu harus boleh `CREATE DATABASE` dan `CREATE ROLE`. Tes membuat database sementara dan menghapusnya di akhir. Jangan arahkan ke produksi.

Yang diuji:

- Setiap tabel `public` memakai RLS dan tercatat di `KELAS` (`publik`, `staf`, `tertutup`) di `rls.test.mjs`. Tabel baru wajib ditambahkan di sana.
- Tidak ada kebijakan tulis untuk `anon`, tidak ada kolom `_enc`/`_hash` di tabel publik, dan fungsi `SECURITY DEFINER` memasang `search_path`.
- `anon` dan warga login tidak bisa menulis tabel mana pun atau memanggil RPC khusus server.
- Skenario per peran: cakupan kabupaten, moderasi laporan, validasi SDB, PKD.
- `snapshot-kebijakan.txt` berisi semua kebijakan. Perubahan kebijakan yang disengaja: jalankan `PERBARUI_SNAPSHOT=1 npm run test:db` dan commit snapshot-nya, supaya perubahannya terlihat di diff PR.

Hasil replay migrasi pada 1 Desember 2026: 180 kebijakan dan hak tabel `anon`/`authenticated` identik dengan produksi. Produksi masih punya lima tabel sisa impor (`_tmp_*`, `_remain2_sql_blob`) dan dua fungsi (`_apply_demografi_values`, `_stg_upsert_profil_rows`) yang tidak ada di migrasi.
