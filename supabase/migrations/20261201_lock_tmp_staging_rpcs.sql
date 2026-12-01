-- Audit backend 2026-12-01 (disetujui pemilik di thread, opsi "Kunci sekarang").
-- Sisa staging profil desa yang dibuat di luar migrasi repo:
--   _tmp_apply_profil_desa_values(text) menjalankan EXECUTE format('... VALUES %s', vals)
--   sebagai SECURITY DEFINER milik postgres, dan anon/authenticated punya EXECUTE.
--   Artinya siapa pun dengan anon key publik bisa menyuntikkan SQL lewat
--   /rest/v1/rpc/_tmp_apply_profil_desa_values atau lewat _tmp_sql_buf + _tmp_buf_apply.
-- Langkah ini tidak menghapus fungsi, tabel, atau baris. Bisa dibalik dengan GRANT.

do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public._tmp_apply_profil_desa_values(text)',
    'public._tmp_buf_append(text)',
    'public._tmp_buf_apply()',
    'public._tmp_buf_reset()'
  ] loop
    if to_regprocedure(fn) is not null then
      execute format('revoke all on function %s from public, anon, authenticated', fn);
    end if;
  end loop;
end $$;

do $$
declare
  t text;
begin
  foreach t in array array['_tmp_sql_buf', '_tmp_b64_parts', '_tmp_sql_b64_chunks', '_remain2_sql_blob'] loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I enable row level security', t);
      execute format('revoke all on table public.%I from public, anon, authenticated', t);
      execute format(
        'comment on table public.%I is %L', t,
        'Sisa staging profil desa. Bukan tabel aplikasi. RLS on tanpa kebijakan; hanya service role / SQL editor.'
      );
    end if;
  end loop;
end $$;
