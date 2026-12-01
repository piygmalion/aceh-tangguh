-- Tinjauan keamanan 2026-12-01: data kejadian draf terbaca publik.
--
-- kejadian_operasi hanya menampilkan baris berstatus aktif/selesai ke publik
-- (kejadian_operasi_select_public), tetapi tabel turunannya memakai
-- USING (true). Siapa pun dengan anon key bisa membaca angka korban, catatan,
-- lokasi, dan kebutuhan rehab milik kejadian berstatus draf atau diarsipkan
-- lewat /rest/v1/<tabel>.
--
-- Perbaikan: aturan baca tabel turunan mengikuti induknya. Staf (is_staff())
-- tetap melihat semua baris, sama seperti di kejadian_operasi.
--   kejadian_dampak, kejadian_lokasi -> kejadian_operasi
--   rehab_kebutuhan                  -> kejadian_operasi
--   rehab_monitoring                 -> rehab_kebutuhan
--
-- Aturan tulis (*_write_staff) tidak diubah. Tidak ada baris yang dihapus.

create or replace function public.sik_kejadian_publik(p_kejadian_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.kejadian_operasi o
    where o.id = p_kejadian_id
      and o.status in ('aktif', 'selesai')
  );
$$;

comment on function public.sik_kejadian_publik(uuid) is
  'true bila kejadian_operasi berstatus aktif/selesai. Dipakai aturan baca publik tabel turunan.';

revoke all on function public.sik_kejadian_publik(uuid) from public;
grant execute on function public.sik_kejadian_publik(uuid) to anon, authenticated;

drop policy if exists kejadian_dampak_select_public on public.kejadian_dampak;
create policy kejadian_dampak_select_public on public.kejadian_dampak
  for select to anon, authenticated
  using (public.sik_kejadian_publik(kejadian_id) or public.is_staff());

drop policy if exists kejadian_lokasi_select_public on public.kejadian_lokasi;
create policy kejadian_lokasi_select_public on public.kejadian_lokasi
  for select to anon, authenticated
  using (public.sik_kejadian_publik(kejadian_id) or public.is_staff());

drop policy if exists rehab_kebutuhan_select_public on public.rehab_kebutuhan;
create policy rehab_kebutuhan_select_public on public.rehab_kebutuhan
  for select to anon, authenticated
  using (public.sik_kejadian_publik(kejadian_id) or public.is_staff());

drop policy if exists rehab_monitoring_select_public on public.rehab_monitoring;
create policy rehab_monitoring_select_public on public.rehab_monitoring
  for select to anon, authenticated
  using (
    public.is_staff()
    or exists (
      select 1 from public.rehab_kebutuhan k
      where k.id = rehab_monitoring.kebutuhan_id
        and public.sik_kejadian_publik(k.kejadian_id)
    )
  );
