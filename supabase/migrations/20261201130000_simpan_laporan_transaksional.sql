-- Perbaikan bug Fase 2.2 (B10). Pelapor dan laporan warga dulu disimpan dengan dua
-- insert terpisah dari aplikasi. Bila insert laporan gagal (mis. nilai tanggal tidak
-- valid), baris laporan_pelapor berisi NIK dan telepon terenkripsi tertinggal tanpa
-- laporan. Fungsi ini menyimpan keduanya dalam satu transaksi.
-- Hanya service_role (rute API laporan) yang boleh memanggilnya.

create or replace function public.simpan_laporan(
  p_tipe text,
  p_pelapor jsonb,
  p_laporan jsonb
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_pelapor_id uuid := (p_pelapor->>'id')::uuid;
begin
  if p_tipe not in ('kejadian', 'penanganan') then
    raise exception 'tipe laporan tidak dikenal: %', p_tipe using errcode = '22023';
  end if;

  insert into public.laporan_pelapor (
    id, nama_enc, nik_hash, nik_enc, telepon_enc, email_enc, kontak_darurat_enc, telepon_hash
  ) values (
    v_pelapor_id,
    p_pelapor->>'nama_enc',
    p_pelapor->>'nik_hash',
    p_pelapor->>'nik_enc',
    p_pelapor->>'telepon_enc',
    p_pelapor->>'email_enc',
    p_pelapor->>'kontak_darurat_enc',
    p_pelapor->>'telepon_hash'
  );

  if p_tipe = 'kejadian' then
    insert into public.laporan_kejadian (
      id, nomor_laporan, pelapor_id, jenis_bencana, status, latitude, longitude,
      kabupaten_kota, kecamatan, desa, skor_urgensi, tampil_di_peta, jawaban_json,
      addendum, submitted_at
    )
    select
      r.id, r.nomor_laporan, v_pelapor_id, r.jenis_bencana, 'submitted', r.latitude, r.longitude,
      r.kabupaten_kota, r.kecamatan, r.desa, coalesce(r.skor_urgensi, 0), false,
      coalesce(r.jawaban_json, '{}'::jsonb), r.addendum, coalesce(r.submitted_at, now())
    from jsonb_populate_record(null::public.laporan_kejadian, p_laporan) as r;
  else
    insert into public.laporan_penanganan (
      id, nomor_laporan, pelapor_id, jenis_bencana, tipe_laporan, fase_penanganan, status,
      status_kebutuhan_sisa, tanggal_penanganan, jam_penanganan, latitude, longitude,
      kabupaten_kota, kecamatan, desa, deskripsi_penanganan, jumlah_penerima_estimasi,
      rating_kepuasan, tampil_di_peta, jawaban_json, addendum, submitted_at
    )
    select
      r.id, r.nomor_laporan, v_pelapor_id, r.jenis_bencana, r.tipe_laporan, r.fase_penanganan, 'submitted',
      r.status_kebutuhan_sisa, r.tanggal_penanganan, r.jam_penanganan, r.latitude, r.longitude,
      r.kabupaten_kota, r.kecamatan, r.desa, r.deskripsi_penanganan, r.jumlah_penerima_estimasi,
      r.rating_kepuasan, false, coalesce(r.jawaban_json, '{}'::jsonb), r.addendum, coalesce(r.submitted_at, now())
    from jsonb_populate_record(null::public.laporan_penanganan, p_laporan) as r;
  end if;
end;
$$;

revoke all on function public.simpan_laporan(text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.simpan_laporan(text, jsonb, jsonb) to service_role;

comment on function public.simpan_laporan(text, jsonb, jsonb) is
  'Simpan laporan_pelapor dan laporan warga (kejadian/penanganan) dalam satu transaksi. Hanya service_role.';
