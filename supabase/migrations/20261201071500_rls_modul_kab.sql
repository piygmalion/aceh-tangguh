-- Audit backend 2026-12-01, temuan #2 (disetujui pemilik di thread: "aturan akses diperketat
-- per modul dan kabupaten di PR terpisah").
--
-- Sebelumnya kebijakan tulis memakai is_staff() saja: tujuh peran staf (termasuk admin_desa,
-- penilai_pkd, admin_rr) dan admin kab mana pun bisa menulis data operasional lintas kab
-- langsung lewat PostgREST, melewati gerbang modul dan kab di API Next.js.
--
-- Migrasi ini mencerminkan gerbang aplikasi di RLS:
--   * modul  : sik_can(module) = src/lib/sik/roles.ts canAccessModule (bawaan peran + admin_role_modules)
--   * kab    : sik_kab_ok(kode, nama) = matchesKabScope / matchesLaporanKabScope (katalog 23 kab)
--   * PKD    : sik_pkd_tugas_ok(...) = src/lib/sik/pkd-access.ts pemilikTugas + penilai/provinsi
-- Kebijakan SELECT tidak diubah. Service role (cron, impor, moderasi laporan) tidak terpengaruh.

-- ---------------------------------------------------------------------------
-- Fungsi pembantu
-- ---------------------------------------------------------------------------

create or replace function public.sik_kab_kode(p_value text)
returns text
language sql
immutable
set search_path = public
as $$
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
  ) as k(kode, nama)
  where k.kode = btrim(p_value) or lower(k.nama) = lower(btrim(p_value))
  limit 1;
$$;

comment on function public.sik_kab_kode(text) is
  'Kode Kemendagri 4 digit untuk kode atau nama kab Aceh (cermin findKabupaten di src/lib/sik/juklak.ts).';

create or replace function public.sik_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case when p.role = 'admin' then 'admin_provinsi' else p.role end
  from public.admin_profiles p
  where p.user_id = auth.uid()
  limit 1;
$$;

create or replace function public.sik_can(p_module text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  with r as (select public.sik_role() as role)
  select case
    when r.role is null then false
    when r.role = 'super_admin' then true
    else coalesce(
      (
        select m.allowed
        from public.admin_role_modules m
        where m.module = p_module
          and (case when m.role = 'admin' then 'admin_provinsi' else m.role end) = r.role
        order by (m.role = r.role) desc
        limit 1
      ),
      case p_module
        when 'overview' then true
        when 'moderasi' then r.role in ('admin_provinsi', 'admin_kabkota')
        when 'kejadian' then r.role in ('admin_provinsi', 'admin_kabkota')
        when 'logistik' then r.role in ('admin_provinsi', 'admin_kabkota')
        when 'master' then r.role = 'admin_provinsi'
        when 'destana' then r.role in ('admin_provinsi', 'admin_kabkota', 'admin_desa', 'penilai_pkd')
        when 'rehab' then r.role in ('admin_rr', 'admin_provinsi', 'admin_kabkota')
        when 'disabilitas' then r.role in ('admin_provinsi', 'admin_kabkota')
        when 'publikCms' then r.role in ('admin_provinsi', 'admin_kabkota')
        when 'dailyBrief' then r.role = 'admin_provinsi'
        else false
      end
    )
  end
  from r;
$$;

comment on function public.sik_can(text) is
  'Cermin canAccessModule (src/lib/sik/roles.ts): super_admin selalu boleh; lainnya admin_role_modules lalu bawaan peran.';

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
        and (public.sik_kab_kode(p_kode) = own.kode or public.sik_kab_kode(p_nama) = own.kode)
      from (
        select public.sik_kab_kode(coalesce(nullif(btrim(p.kode_kabupaten), ''), nullif(btrim(p.kabupaten), ''))) as kode
        from public.admin_profiles p
        where p.user_id = auth.uid()
        limit 1
      ) own
    ), false)
  end;
$$;

comment on function public.sik_kab_ok(text, text) is
  'True untuk peran non-kab; admin_kabkota hanya bila kode/nama baris menunjuk kab katalog miliknya.';

create or replace function public.sik_kejadian_kab_ok(p_kejadian_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.sik_role() is distinct from 'admin_kabkota' then true
    when p_kejadian_id is null then false
    else coalesce((
      select public.sik_kab_ok(o.kode_kabupaten, o.kabupaten)
      from public.kejadian_operasi o
      where o.id = p_kejadian_id
    ), false)
  end;
$$;

create or replace function public.sik_rehab_kab_ok(p_kebutuhan_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.sik_role() is distinct from 'admin_kabkota' then true
    when p_kebutuhan_id is null then false
    else coalesce((
      select case
        when r.kejadian_id is not null then public.sik_kejadian_kab_ok(r.kejadian_id)
        else public.sik_kab_ok(r.kode_kabupaten, r.kabupaten)
      end
      from public.rehab_kebutuhan r
      where r.id = p_kebutuhan_id
    ), false)
  end;
$$;

create or replace function public.sik_pkd_tugas_ok(p_kode_desa text, p_kode_kab text, p_kab text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case public.sik_role()
    when 'super_admin' then true
    when 'admin_provinsi' then true
    when 'penilai_pkd' then true
    when 'admin_desa' then public.staff_kode_desa() is not null
      and public.staff_kode_desa() = btrim(p_kode_desa)
    when 'admin_kabkota' then public.sik_kab_ok(p_kode_kab, p_kab)
    else false
  end;
$$;

create or replace function public.sik_pkd_tugas_id_ok(p_tugas_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select public.sik_pkd_tugas_ok(t.kode_desa_kelurahan, t.kode_kabupaten, t.kabupaten)
    from public.pkd_tugas t
    where t.id = p_tugas_id
  ), false);
$$;

revoke all on function public.sik_role() from public, anon;
revoke all on function public.sik_can(text) from public, anon;
revoke all on function public.sik_kab_ok(text, text) from public, anon;
revoke all on function public.sik_kejadian_kab_ok(uuid) from public, anon;
revoke all on function public.sik_rehab_kab_ok(uuid) from public, anon;
revoke all on function public.sik_pkd_tugas_ok(text, text, text) from public, anon;
revoke all on function public.sik_pkd_tugas_id_ok(uuid) from public, anon;
grant execute on function public.sik_role() to authenticated;
grant execute on function public.sik_can(text) to authenticated;
grant execute on function public.sik_kab_ok(text, text) to authenticated;
grant execute on function public.sik_kejadian_kab_ok(uuid) to authenticated;
grant execute on function public.sik_rehab_kab_ok(uuid) to authenticated;
grant execute on function public.sik_pkd_tugas_ok(text, text, text) to authenticated;
grant execute on function public.sik_pkd_tugas_id_ok(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Kejadian (modul kejadian + kab kejadian induk). Kunci data statis tetap.
-- ---------------------------------------------------------------------------

drop policy if exists kejadian_operasi_write_staff on public.kejadian_operasi;
create policy kejadian_operasi_write_staff on public.kejadian_operasi
  for all to authenticated
  using (
    public.sik_can('kejadian') and public.sik_kab_ok(kode_kabupaten, kabupaten)
    and (fase_data is distinct from 'statis' or public.is_walidata())
  )
  with check (
    public.sik_can('kejadian') and public.sik_kab_ok(kode_kabupaten, kabupaten)
    and (fase_data is distinct from 'statis' or public.is_walidata())
  );

drop policy if exists kejadian_dampak_write_staff on public.kejadian_dampak;
create policy kejadian_dampak_write_staff on public.kejadian_dampak
  for all to authenticated
  using (
    public.sik_can('kejadian') and public.sik_kejadian_kab_ok(kejadian_id)
    and exists (select 1 from public.kejadian_operasi o
                where o.id = kejadian_dampak.kejadian_id and o.fase_data is distinct from 'statis')
  )
  with check (
    public.sik_can('kejadian') and public.sik_kejadian_kab_ok(kejadian_id)
    and exists (select 1 from public.kejadian_operasi o
                where o.id = kejadian_dampak.kejadian_id and o.fase_data is distinct from 'statis')
  );

drop policy if exists pengungsian_kaji_write_staff on public.pengungsian_kaji;
create policy pengungsian_kaji_write_staff on public.pengungsian_kaji
  for all to authenticated
  using (
    public.sik_can('kejadian') and public.sik_kejadian_kab_ok(kejadian_id)
    and exists (select 1 from public.kejadian_operasi o
                where o.id = pengungsian_kaji.kejadian_id and o.fase_data is distinct from 'statis')
  )
  with check (
    public.sik_can('kejadian') and public.sik_kejadian_kab_ok(kejadian_id)
    and exists (select 1 from public.kejadian_operasi o
                where o.id = pengungsian_kaji.kejadian_id and o.fase_data is distinct from 'statis')
  );

drop policy if exists kejadian_lokasi_write_staff on public.kejadian_lokasi;
create policy kejadian_lokasi_write_staff on public.kejadian_lokasi
  for all to authenticated
  using (
    public.sik_can('kejadian') and public.sik_kejadian_kab_ok(kejadian_id)
    and exists (select 1 from public.kejadian_operasi o
                where o.id = kejadian_lokasi.kejadian_id
                  and (o.fase_data is distinct from 'statis' or public.is_walidata()))
  )
  with check (
    public.sik_can('kejadian') and public.sik_kejadian_kab_ok(kejadian_id)
    and exists (select 1 from public.kejadian_operasi o
                where o.id = kejadian_lokasi.kejadian_id
                  and (o.fase_data is distinct from 'statis' or public.is_walidata()))
  );

drop policy if exists kejadian_korban_write_staff on public.kejadian_korban;
create policy kejadian_korban_write_staff on public.kejadian_korban
  for all to authenticated
  using (public.sik_can('kejadian') and public.sik_kejadian_kab_ok(kejadian_id))
  with check (public.sik_can('kejadian') and public.sik_kejadian_kab_ok(kejadian_id));

drop policy if exists pengungsi_terpilah_write_staff on public.pengungsi_terpilah;
create policy pengungsi_terpilah_write_staff on public.pengungsi_terpilah
  for all to authenticated
  using (public.sik_can('kejadian') and public.sik_kejadian_kab_ok(kejadian_id))
  with check (public.sik_can('kejadian') and public.sik_kejadian_kab_ok(kejadian_id));

drop policy if exists kerusakan_aset_write_staff on public.kerusakan_aset;
create policy kerusakan_aset_write_staff on public.kerusakan_aset
  for all to authenticated
  using (
    public.sik_can('kejadian') and case
      when kejadian_id is not null then public.sik_kejadian_kab_ok(kejadian_id)
      else public.sik_kab_ok(kode_kabupaten, kabupaten)
    end
  )
  with check (
    public.sik_can('kejadian') and case
      when kejadian_id is not null then public.sik_kejadian_kab_ok(kejadian_id)
      else public.sik_kab_ok(kode_kabupaten, kabupaten)
    end
  );

-- ---------------------------------------------------------------------------
-- Moderasi laporan warga (modul moderasi + kab dari kabupaten_kota).
-- ---------------------------------------------------------------------------

drop policy if exists laporan_kejadian_update_staff on public.laporan_kejadian;
create policy laporan_kejadian_update_staff on public.laporan_kejadian
  for update to authenticated
  using (public.sik_can('moderasi') and public.sik_kab_ok(kabupaten_kota, kabupaten_kota))
  with check (public.sik_can('moderasi') and public.sik_kab_ok(kabupaten_kota, kabupaten_kota));

drop policy if exists laporan_penanganan_update_staff on public.laporan_penanganan;
create policy laporan_penanganan_update_staff on public.laporan_penanganan
  for update to authenticated
  using (public.sik_can('moderasi') and public.sik_kab_ok(kabupaten_kota, kabupaten_kota))
  with check (public.sik_can('moderasi') and public.sik_kab_ok(kabupaten_kota, kabupaten_kota));

-- Tabel reports warisan tanpa kolom kab: kab ditolak (authorizeLegacyReports).
drop policy if exists reports_update_staff on public.reports;
create policy reports_update_staff on public.reports
  for update to authenticated
  using (public.sik_can('moderasi') and public.sik_role() is distinct from 'admin_kabkota')
  with check (public.sik_can('moderasi') and public.sik_role() is distinct from 'admin_kabkota');

-- ---------------------------------------------------------------------------
-- Master dan logistik (modul + kab baris atau kab kejadian).
-- ---------------------------------------------------------------------------

drop policy if exists instansi_write_staff on public.instansi;
create policy instansi_write_staff on public.instansi
  for all to authenticated
  using (public.sik_can('master') and public.sik_kab_ok(kode_kabupaten, kabupaten))
  with check (public.sik_can('master') and public.sik_kab_ok(kode_kabupaten, kabupaten));

drop policy if exists tempat_pengungsian_write_staff on public.tempat_pengungsian;
create policy tempat_pengungsian_write_staff on public.tempat_pengungsian
  for all to authenticated
  using (public.sik_can('master') and public.sik_kab_ok(kode_kabupaten, kabupaten))
  with check (public.sik_can('master') and public.sik_kab_ok(kode_kabupaten, kabupaten));

drop policy if exists jenis_bencana_write_staff on public.jenis_bencana;
create policy jenis_bencana_write_staff on public.jenis_bencana
  for all to authenticated
  using (public.sik_can('master'))
  with check (public.sik_can('master'));

drop policy if exists nama_kejadian_write_staff on public.nama_kejadian;
create policy nama_kejadian_write_staff on public.nama_kejadian
  for all to authenticated
  using (public.sik_can('kejadian'))
  with check (public.sik_can('kejadian'));

drop policy if exists personil_write_staff on public.personil;
create policy personil_write_staff on public.personil
  for all to authenticated
  using (public.sik_can('logistik') and public.sik_kab_ok(kode_kabupaten, kabupaten))
  with check (public.sik_can('logistik') and public.sik_kab_ok(kode_kabupaten, kabupaten));

drop policy if exists peralatan_write_staff on public.peralatan;
create policy peralatan_write_staff on public.peralatan
  for all to authenticated
  using (public.sik_can('logistik') and public.sik_kab_ok(kode_kabupaten, kabupaten))
  with check (public.sik_can('logistik') and public.sik_kab_ok(kode_kabupaten, kabupaten));

drop policy if exists kebutuhan_dasar_write_staff on public.kebutuhan_dasar;
create policy kebutuhan_dasar_write_staff on public.kebutuhan_dasar
  for all to authenticated
  using (public.sik_can('logistik') and public.sik_kab_ok(kode_kabupaten, kabupaten))
  with check (public.sik_can('logistik') and public.sik_kab_ok(kode_kabupaten, kabupaten));

drop policy if exists distribusi_personil_write_staff on public.distribusi_personil;
create policy distribusi_personil_write_staff on public.distribusi_personil
  for all to authenticated
  using (public.sik_can('logistik') and public.sik_kejadian_kab_ok(kejadian_id))
  with check (public.sik_can('logistik') and public.sik_kejadian_kab_ok(kejadian_id));

drop policy if exists distribusi_peralatan_write_staff on public.distribusi_peralatan;
create policy distribusi_peralatan_write_staff on public.distribusi_peralatan
  for all to authenticated
  using (public.sik_can('logistik') and public.sik_kejadian_kab_ok(kejadian_id))
  with check (public.sik_can('logistik') and public.sik_kejadian_kab_ok(kejadian_id));

drop policy if exists distribusi_kebutuhan_write_staff on public.distribusi_kebutuhan;
create policy distribusi_kebutuhan_write_staff on public.distribusi_kebutuhan
  for all to authenticated
  using (public.sik_can('logistik') and public.sik_kejadian_kab_ok(kejadian_id))
  with check (public.sik_can('logistik') and public.sik_kejadian_kab_ok(kejadian_id));

-- ---------------------------------------------------------------------------
-- Disabilitas, rehab, konten publik.
-- ---------------------------------------------------------------------------

drop policy if exists disabilitas_agregat_write_staff on public.disabilitas_agregat;
create policy disabilitas_agregat_write_staff on public.disabilitas_agregat
  for all to authenticated
  using (public.sik_can('disabilitas') and public.sik_kab_ok(kode_kabupaten, kabupaten))
  with check (public.sik_can('disabilitas') and public.sik_kab_ok(kode_kabupaten, kabupaten));

drop policy if exists rehab_kebutuhan_write_staff on public.rehab_kebutuhan;
create policy rehab_kebutuhan_write_staff on public.rehab_kebutuhan
  for all to authenticated
  using (
    public.sik_can('rehab') and case
      when kejadian_id is not null then public.sik_kejadian_kab_ok(kejadian_id)
      else public.sik_kab_ok(kode_kabupaten, kabupaten)
    end
  )
  with check (
    public.sik_can('rehab') and case
      when kejadian_id is not null then public.sik_kejadian_kab_ok(kejadian_id)
      else public.sik_kab_ok(kode_kabupaten, kabupaten)
    end
  );

drop policy if exists rehab_monitoring_write_staff on public.rehab_monitoring;
create policy rehab_monitoring_write_staff on public.rehab_monitoring
  for all to authenticated
  using (public.sik_can('rehab') and public.sik_rehab_kab_ok(kebutuhan_id))
  with check (public.sik_can('rehab') and public.sik_rehab_kab_ok(kebutuhan_id));

drop policy if exists rehab_penerima_write_staff on public.rehab_penerima;
create policy rehab_penerima_write_staff on public.rehab_penerima
  for all to authenticated
  using (public.sik_can('rehab') and public.sik_rehab_kab_ok(kebutuhan_id))
  with check (public.sik_can('rehab') and public.sik_rehab_kab_ok(kebutuhan_id));

drop policy if exists nomor_penting_write_staff on public.nomor_penting;
create policy nomor_penting_write_staff on public.nomor_penting
  for all to authenticated
  using (public.sik_can('publikCms'))
  with check (public.sik_can('publikCms'));

drop policy if exists pelatihan_write_staff on public.pelatihan;
create policy pelatihan_write_staff on public.pelatihan
  for all to authenticated
  using (public.sik_can('publikCms'))
  with check (public.sik_can('publikCms'));

drop policy if exists permintaan_pelatihan_write_staff on public.permintaan_pelatihan;
create policy permintaan_pelatihan_write_staff on public.permintaan_pelatihan
  for all to authenticated
  using (public.sik_can('publikCms'))
  with check (public.sik_can('publikCms'));

drop policy if exists mitra_halaman_write_staff on public.mitra_halaman;
create policy mitra_halaman_write_staff on public.mitra_halaman
  for all to authenticated
  using (public.sik_can('publikCms'))
  with check (public.sik_can('publikCms'));

drop policy if exists panduan_faq_write_staff on public.panduan_faq;
create policy panduan_faq_write_staff on public.panduan_faq
  for all to authenticated
  using (public.sik_can('publikCms'))
  with check (public.sik_can('publikCms'));

drop policy if exists panduan_unknown_write_staff on public.panduan_unknown;
create policy panduan_unknown_write_staff on public.panduan_unknown
  for all to authenticated
  using (public.sik_can('publikCms'))
  with check (public.sik_can('publikCms'));

-- Tilikan kerusakan infrastruktur: hanya diisi skrip impor (service role). Baca tetap untuk staf.
drop policy if exists tilikan_kerusakan_infra_staff_all on public.tilikan_kerusakan_infra;
drop policy if exists tilikan_kerusakan_infra_select_staff on public.tilikan_kerusakan_infra;
drop policy if exists tilikan_kerusakan_infra_write_walidata on public.tilikan_kerusakan_infra;
create policy tilikan_kerusakan_infra_select_staff on public.tilikan_kerusakan_infra
  for select to authenticated
  using (public.is_staff());
create policy tilikan_kerusakan_infra_write_walidata on public.tilikan_kerusakan_infra
  for all to authenticated
  using (public.is_walidata())
  with check (public.is_walidata());

-- ---------------------------------------------------------------------------
-- PKD (pkd-access.ts). Instrumen pertanyaan hanya provinsi.
-- ---------------------------------------------------------------------------

drop policy if exists pkd_tugas_write_staff on public.pkd_tugas;
create policy pkd_tugas_write_staff on public.pkd_tugas
  for all to authenticated
  using (public.sik_pkd_tugas_ok(kode_desa_kelurahan, kode_kabupaten, kabupaten))
  with check (public.sik_pkd_tugas_ok(kode_desa_kelurahan, kode_kabupaten, kabupaten));

drop policy if exists pkd_jawaban_write_staff on public.pkd_jawaban;
create policy pkd_jawaban_write_staff on public.pkd_jawaban
  for all to authenticated
  using (public.sik_pkd_tugas_id_ok(tugas_id))
  with check (public.sik_pkd_tugas_id_ok(tugas_id));

drop policy if exists pkd_tahun_write_staff on public.pkd_tahun;
create policy pkd_tahun_write_staff on public.pkd_tahun
  for all to authenticated
  using (public.sik_role() in ('super_admin', 'admin_provinsi', 'admin_kabkota', 'admin_desa', 'penilai_pkd'))
  with check (public.sik_role() in ('super_admin', 'admin_provinsi', 'admin_kabkota', 'admin_desa', 'penilai_pkd'));

drop policy if exists pkd_komponen_write_staff on public.pkd_komponen;
create policy pkd_komponen_write_staff on public.pkd_komponen
  for all to authenticated
  using (public.is_walidata())
  with check (public.is_walidata());

drop policy if exists pkd_indikator_write_staff on public.pkd_indikator;
create policy pkd_indikator_write_staff on public.pkd_indikator
  for all to authenticated
  using (public.is_walidata())
  with check (public.is_walidata());

drop policy if exists pkd_pertanyaan_write_staff on public.pkd_pertanyaan;
create policy pkd_pertanyaan_write_staff on public.pkd_pertanyaan
  for all to authenticated
  using (public.is_walidata())
  with check (public.is_walidata());
