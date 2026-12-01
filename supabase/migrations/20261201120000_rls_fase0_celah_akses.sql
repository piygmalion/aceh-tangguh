-- Rencana perbaikan bug 1 Des 2026, Fase 0: tutup celah aturan akses (RLS) di produksi.
-- Temuan bug hunt (laporan A / laporan B):
--   A3       pkd_tahun FOR ALL membuat admin desa/kab/penilai bisa DELETE satu tahun; cascade menghapus semua PKD.
--   B2       Pemilik tugas PKD (desa/kab) bisa memfinalkan dan menilai tugasnya sendiri lewat REST.
--   B13      publikasi_kegiatan tidak punya kebijakan tulis, editor database admin selalu gagal.
--   C12      panduan_unknown masih bisa di-insert anon langsung tanpa rate limit.
--   B-P1-09  sdb_validasi INSERT cukup is_ops(): admin kab bisa memalsukan "diterima" untuk kab mana pun.
--   B-P1-10  overlay_calon_kejadian SELECT/INSERT/UPDATE cukup is_ops(), tanpa batas modul dan kab.
--   B-P2-04  sik_kab_ok menerima kode ATAU nama: baris bisa diberi kode kab lain asal namanya cocok.
--   seam B   laporan_pelapor (PII) terbaca semua is_ops() tanpa batas kab.
--   B-P2-10  nomor_penting bisa diubah admin kab mana pun (keputusan bawaan: dibatasi ke kab sendiri).
--
-- Service role (cron, impor, rute yang sengaja memakai service client) tidak terpengaruh.
-- Urutan penerapan: merge PR dulu (rute /api/panduan/unknown pindah ke service role), baru jalankan berkas ini.

-- ---------------------------------------------------------------------------
-- 1. Katalog kab: terima kode bertitik (11.16) dan awalan "Kabupaten"/"Kab."/"Kota".
-- ---------------------------------------------------------------------------

create or replace function public.sik_kab_kode(p_value text)
returns text
language sql
immutable
set search_path = public
as $$
  with v as (
    select
      regexp_replace(btrim(coalesce(p_value, '')), '\.', '', 'g') as kode,
      regexp_replace(lower(btrim(coalesce(p_value, ''))), '^(kabupaten|kab\.?|kota)\s+', '') as nama
  )
  select k.kode
  from (values
      ('1101', 'Aceh Selatan'),
      ('1102', 'Aceh Tenggara'),
      ('1103', 'Aceh Timur'),
      ('1104', 'Aceh Tengah'),
      ('1105', 'Aceh Barat'),
      ('1106', 'Aceh Besar'),
      ('1107', 'Pidie'),
      ('1108', 'Aceh Utara'),
      ('1109', 'Simeulue'),
      ('1110', 'Aceh Singkil'),
      ('1111', 'Bireuen'),
      ('1112', 'Aceh Barat Daya'),
      ('1113', 'Gayo Lues'),
      ('1116', 'Aceh Tamiang'),
      ('1115', 'Nagan Raya'),
      ('1114', 'Aceh Jaya'),
      ('1117', 'Bener Meriah'),
      ('1118', 'Pidie Jaya'),
      ('1171', 'Banda Aceh'),
      ('1172', 'Sabang'),
      ('1174', 'Langsa'),
      ('1173', 'Lhokseumawe'),
      ('1175', 'Subulussalam')
  ) as k(kode, nama), v
  where k.kode = v.kode or lower(k.nama) = v.nama
  limit 1;
$$;

-- ---------------------------------------------------------------------------
-- 2. sik_kab_ok: untuk admin kab, setiap nilai kode/nama yang terisi wajib menunjuk kab miliknya,
--    dan minimal satu terisi. Peran lain tetap true.
-- ---------------------------------------------------------------------------

create or replace function public.sik_kab_ok(p_kode text, p_nama text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.sik_role() is distinct from 'admin_kabkota' then true
    else coalesce((
      select own.kode is not null
        and (nullif(btrim(p_kode), '') is not null or nullif(btrim(p_nama), '') is not null)
        and (nullif(btrim(p_kode), '') is null or public.sik_kab_kode(p_kode) is not distinct from own.kode)
        and (nullif(btrim(p_nama), '') is null or public.sik_kab_kode(p_nama) is not distinct from own.kode)
      from (
        select public.sik_kab_kode(coalesce(nullif(btrim(p.kode_kabupaten), ''), nullif(btrim(p.kabupaten), ''))) as kode
        from public.admin_profiles p
        where p.user_id = auth.uid()
        limit 1
      ) own
    ), false)
  end;
$$;

-- ---------------------------------------------------------------------------
-- 3. PKD: tahun hanya boleh ditambah oleh peran PKD; ubah/hapus hanya walidata.
-- ---------------------------------------------------------------------------

drop policy if exists pkd_tahun_write_staff on public.pkd_tahun;
drop policy if exists pkd_tahun_insert_staff on public.pkd_tahun;
drop policy if exists pkd_tahun_modify_walidata on public.pkd_tahun;

create policy pkd_tahun_insert_staff on public.pkd_tahun
  for insert to authenticated
  with check (public.sik_role() in ('super_admin', 'admin_provinsi', 'admin_kabkota', 'admin_desa', 'penilai_pkd'));

create policy pkd_tahun_modify_walidata on public.pkd_tahun
  for all to authenticated
  using (public.is_walidata())
  with check (public.is_walidata());

-- ---------------------------------------------------------------------------
-- 4. PKD: pemilik tugas (admin_desa, admin_kabkota) hanya boleh mengisi jawaban dan mengajukan.
--    Status, indeks, level, evaluasi, dan penghapusan dijaga trigger (cermin pkd-access.ts).
-- ---------------------------------------------------------------------------

create or replace function public.sik_pkd_pemilik_saja()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.sik_role() in ('admin_desa', 'admin_kabkota'), false);
$$;

revoke all on function public.sik_pkd_pemilik_saja() from public, anon;
grant execute on function public.sik_pkd_pemilik_saja() to authenticated;

create or replace function public.pkd_tugas_jaga_pemilik()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.sik_pkd_pemilik_saja() then
    return coalesce(new, old);
  end if;

  if tg_op = 'DELETE' then
    raise exception 'pkd_tugas: pemilik tugas tidak boleh menghapus' using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then
    if new.status is distinct from 'draft' or new.indeks is not null or new.level is not null
       or new.finalized_at is not null then
      raise exception 'pkd_tugas: tugas baru harus berstatus draft' using errcode = '42501';
    end if;
    return new;
  end if;

  -- UPDATE
  if new.indeks is distinct from old.indeks or new.level is distinct from old.level
     or new.finalized_at is distinct from old.finalized_at
     or new.tahun_id is distinct from old.tahun_id
     or new.kode_desa_kelurahan is distinct from old.kode_desa_kelurahan then
    raise exception 'pkd_tugas: kolom penilaian hanya untuk penilai/provinsi' using errcode = '42501';
  end if;
  if new.status is distinct from old.status
     and not (old.status in ('draft', 'returned') and new.status = 'submitted') then
    raise exception 'pkd_tugas: pemilik hanya boleh mengajukan (draft/returned -> submitted)' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists pkd_tugas_jaga_pemilik on public.pkd_tugas;
create trigger pkd_tugas_jaga_pemilik
  before insert or update or delete on public.pkd_tugas
  for each row execute function public.pkd_tugas_jaga_pemilik();

create or replace function public.pkd_jawaban_jaga_pemilik()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  status_tugas text;
begin
  if not public.sik_pkd_pemilik_saja() then
    return coalesce(new, old);
  end if;

  select t.status into status_tugas
  from public.pkd_tugas t
  where t.id = coalesce(new.tugas_id, old.tugas_id);

  if status_tugas is null or status_tugas not in ('draft', 'returned') then
    raise exception 'pkd_jawaban: jawaban hanya bisa diubah saat tugas draft/returned' using errcode = '42501';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  if coalesce(new.evaluasi, 'pending') <> 'pending' then
    raise exception 'pkd_jawaban: evaluasi hanya untuk penilai/provinsi' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and new.rekomendasi is distinct from old.rekomendasi then
    raise exception 'pkd_jawaban: rekomendasi hanya untuk penilai/provinsi' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' and new.rekomendasi is not null then
    raise exception 'pkd_jawaban: rekomendasi hanya untuk penilai/provinsi' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists pkd_jawaban_jaga_pemilik on public.pkd_jawaban;
create trigger pkd_jawaban_jaga_pemilik
  before insert or update or delete on public.pkd_jawaban
  for each row execute function public.pkd_jawaban_jaga_pemilik();

revoke all on function public.pkd_tugas_jaga_pemilik() from public, anon, authenticated;
revoke all on function public.pkd_jawaban_jaga_pemilik() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. sdb_validasi: modul kejadian + kab kejadian; hanya walidata yang boleh selain "diajukan".
-- ---------------------------------------------------------------------------

drop policy if exists sdb_validasi_insert_ops on public.sdb_validasi;
create policy sdb_validasi_insert_ops on public.sdb_validasi
  for insert to authenticated
  with check (
    public.sik_can('kejadian')
    and public.sik_kejadian_kab_ok(kejadian_id)
    and (status = 'diajukan' or public.is_walidata())
    and (created_by is null or created_by = auth.uid())
  );

-- ---------------------------------------------------------------------------
-- 6. overlay_calon_kejadian: modul kejadian + kab baris.
-- ---------------------------------------------------------------------------

drop policy if exists overlay_calon_kejadian_select_ops on public.overlay_calon_kejadian;
create policy overlay_calon_kejadian_select_ops on public.overlay_calon_kejadian
  for select to authenticated
  using (public.sik_can('kejadian') and public.sik_kab_ok(kode_kabupaten, kabupaten));

drop policy if exists overlay_calon_kejadian_insert_ops on public.overlay_calon_kejadian;
create policy overlay_calon_kejadian_insert_ops on public.overlay_calon_kejadian
  for insert to authenticated
  with check (public.sik_can('kejadian') and public.sik_kab_ok(kode_kabupaten, kabupaten));

drop policy if exists overlay_calon_kejadian_update_ops on public.overlay_calon_kejadian;
create policy overlay_calon_kejadian_update_ops on public.overlay_calon_kejadian
  for update to authenticated
  using (public.sik_can('kejadian') and public.sik_kab_ok(kode_kabupaten, kabupaten))
  with check (public.sik_can('kejadian') and public.sik_kab_ok(kode_kabupaten, kabupaten));

-- ---------------------------------------------------------------------------
-- 7. laporan_pelapor (PII): admin kab hanya pelapor dari laporan kabnya.
-- ---------------------------------------------------------------------------

drop policy if exists laporan_pelapor_select_staff on public.laporan_pelapor;
create policy laporan_pelapor_select_staff on public.laporan_pelapor
  for select to authenticated
  using (
    public.is_ops()
    and (
      public.sik_role() is distinct from 'admin_kabkota'
      or exists (
        select 1 from public.laporan_kejadian lk
        where lk.pelapor_id = laporan_pelapor.id
          and public.sik_kab_ok(lk.kabupaten_kota, lk.kabupaten_kota)
      )
      or exists (
        select 1 from public.laporan_penanganan lp
        where lp.pelapor_id = laporan_pelapor.id
          and public.sik_kab_ok(lp.kabupaten_kota, lp.kabupaten_kota)
      )
    )
  );

-- ---------------------------------------------------------------------------
-- 8. nomor_penting: admin kab hanya baris kabnya (baris provinsi tanpa kab tidak bisa diubah kab).
-- ---------------------------------------------------------------------------

drop policy if exists nomor_penting_write_staff on public.nomor_penting;
create policy nomor_penting_write_staff on public.nomor_penting
  for all to authenticated
  using (public.sik_can('publikCms') and public.sik_kab_ok(kode_kabupaten, kabupaten))
  with check (public.sik_can('publikCms') and public.sik_kab_ok(kode_kabupaten, kabupaten));

-- ---------------------------------------------------------------------------
-- 9. publikasi_kegiatan: super_admin boleh menulis (editor database admin).
-- ---------------------------------------------------------------------------

grant insert, update, delete on table public.publikasi_kegiatan to authenticated;

drop policy if exists publikasi_kegiatan_insert_super on public.publikasi_kegiatan;
create policy publikasi_kegiatan_insert_super on public.publikasi_kegiatan
  for insert to authenticated
  with check (public.is_super_admin());

drop policy if exists publikasi_kegiatan_update_super on public.publikasi_kegiatan;
create policy publikasi_kegiatan_update_super on public.publikasi_kegiatan
  for update to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

drop policy if exists publikasi_kegiatan_delete_super on public.publikasi_kegiatan;
create policy publikasi_kegiatan_delete_super on public.publikasi_kegiatan
  for delete to authenticated
  using (public.is_super_admin());

-- ---------------------------------------------------------------------------
-- 10. panduan_unknown: insert hanya lewat rute Next.js (service role), dengan batas panjang di tabel.
-- ---------------------------------------------------------------------------

drop policy if exists panduan_unknown_insert_anon on public.panduan_unknown;
revoke insert, update, delete, truncate on public.panduan_unknown from anon;

alter table public.panduan_unknown
  drop constraint if exists panduan_unknown_panjang_chk;
alter table public.panduan_unknown
  add constraint panduan_unknown_panjang_chk check (
    char_length(query_sanitized) <= 160
    and char_length(pathname) <= 80
    and (locale is null or char_length(locale) <= 8)
    and (reason is null or char_length(reason) <= 32)
  ) not valid;
