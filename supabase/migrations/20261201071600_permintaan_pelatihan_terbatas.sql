-- Audit backend 2026-12-01, temuan #5. Pemilik meminta "batasi permintaan pelatihan dari publik".
--
-- Sebelumnya kebijakan permintaan_pelatihan_insert_anon (WITH CHECK true) membuat siapa pun dengan
-- anon key bisa POST /rest/v1/permintaan_pelatihan tanpa batas, melewati rate limit dan Zod di
-- POST /api/sik/public. Sekarang:
--   1. INSERT publik hanya lewat rute Next.js (service role). Kebijakan anon dicabut.
--   2. Batas panjang kolom di tabel sebagai lapis kedua (cermin permintaanPelatihanSchema).
--   3. Penghitung rate limit di Postgres (public.rate_limit_hit) agar batas per IP tetap berlaku
--      lintas instance Vercel walaupun Upstash belum dipasang. Hanya service role yang bisa memanggil.
-- Staf tetap menulis lewat permintaan_pelatihan_write_staff (20261201_rls_modul_kab.sql).

drop policy if exists permintaan_pelatihan_insert_anon on public.permintaan_pelatihan;
revoke insert, update, delete, truncate on public.permintaan_pelatihan from anon;

alter table public.permintaan_pelatihan
  drop constraint if exists permintaan_pelatihan_panjang_chk;
alter table public.permintaan_pelatihan
  add constraint permintaan_pelatihan_panjang_chk check (
    char_length(judul) <= 200
    and (desa is null or char_length(desa) <= 120)
    and (kontak_nama is null or char_length(kontak_nama) <= 120)
    and (kontak_email is null or char_length(kontak_email) <= 254)
    and (kontak_telepon is null or char_length(kontak_telepon) <= 40)
    and (alamat is null or char_length(alamat) <= 400)
  );

-- ---------------------------------------------------------------------------
-- Rate limit jendela tetap. Kunci berisi hash IP (bukan IP mentah) dari aplikasi.
-- ---------------------------------------------------------------------------

create table if not exists public.rate_limit_hit (
  bucket text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (bucket, window_start)
);

alter table public.rate_limit_hit enable row level security;
revoke all on public.rate_limit_hit from public, anon, authenticated;

comment on table public.rate_limit_hit is
  'Penghitung rate limit publik (fallback saat Upstash tidak dipasang). Hanya service role.';

create or replace function public.rate_limit_hit(p_key text, p_limit int, p_window_seconds int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  w int := greatest(1, coalesce(p_window_seconds, 3600));
  start_at timestamptz := to_timestamp(floor(extract(epoch from now()) / w) * w);
  n int;
begin
  if p_key is null or btrim(p_key) = '' or char_length(p_key) > 200 then
    return false;
  end if;

  insert into public.rate_limit_hit as h (bucket, window_start, hits)
  values (p_key, start_at, 1)
  on conflict (bucket, window_start) do update set hits = h.hits + 1
  returning h.hits into n;

  -- Bersihkan jendela lama sesekali agar tabel tetap kecil.
  if random() < 0.02 then
    delete from public.rate_limit_hit where window_start < now() - interval '2 days';
  end if;

  return n <= greatest(0, p_limit);
end;
$$;

revoke all on function public.rate_limit_hit(text, int, int) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, int, int) to service_role;

comment on function public.rate_limit_hit(text, int, int) is
  'Tambah hit untuk kunci di jendela tetap; true bila masih dalam batas. Dipakai rateLimitAsync tanpa Upstash.';
