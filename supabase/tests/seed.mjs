// Data contoh untuk tes RLS. Dimasukkan sebagai pemilik database (melewati RLS).

import { PERSONA } from "./db.mjs";

export const ID = {
  kejadianBesar: "a0000000-0000-4000-8000-000000000001", // 1106, aktif, dinamis
  kejadianSelatan: "a0000000-0000-4000-8000-000000000002", // 1101, draft, dinamis
  kejadianStatis: "a0000000-0000-4000-8000-000000000003", // 1106, aktif, statis
  korbanBesar: "a1000000-0000-4000-8000-000000000001",
  korbanSelatan: "a1000000-0000-4000-8000-000000000002",
  pelaporBesar: "b0000000-0000-4000-8000-000000000001",
  pelaporBanda: "b0000000-0000-4000-8000-000000000002",
  laporanBesar: "b1000000-0000-4000-8000-000000000001", // Aceh Besar, submitted
  laporanBanda: "b1000000-0000-4000-8000-000000000002", // Banda Aceh, approved + tampil
  tahun: "c0000000-0000-4000-8000-000000000001",
  tugasDesa: "c1000000-0000-4000-8000-000000000001", // desa milik admin_desa, draft
  tugasLain: "c1000000-0000-4000-8000-000000000002", // Aceh Selatan, final
  calonBesar: "d0000000-0000-4000-8000-000000000001", // kode '11.06'
  calonSelatan: "d0000000-0000-4000-8000-000000000002",
  reportTerbit: "e0000000-0000-4000-8000-000000000001",
  reportAntre: "e0000000-0000-4000-8000-000000000002",
  nomorBesar: "f0000000-0000-4000-8000-000000000001",
  nomorProvinsi: "f0000000-0000-4000-8000-000000000002",
};

export async function isiData(pool) {
  const q = (sql, p) => pool.query(sql, p);

  for (const p of Object.values(PERSONA)) {
    if (!p.uid) continue;
    await q("insert into auth.users (id, email) values ($1, $2)", [p.uid, `${p.uid}@uji.invalid`]);
    if (!p.role) continue;
    await q(
      `insert into public.admin_profiles (user_id, role, kode_kabupaten, kabupaten, kode_desa_kelurahan)
       values ($1, $2, $3, $4, $5)`,
      [p.uid, p.role, p.kode_kabupaten ?? null, p.kabupaten ?? null, p.kode_desa_kelurahan ?? null],
    );
  }

  await q(
    `insert into public.kejadian_operasi
       (id, jenis_bencana, nama_kejadian, waktu_kejadian, kode_kabupaten, kabupaten, status, fase_data)
     values
       ($1, 'banjir', 'Banjir Aceh Besar', now(), '1106', 'Aceh Besar', 'aktif', 'dinamis'),
       ($2, 'longsor', 'Longsor Aceh Selatan', now(), '1101', 'Aceh Selatan', 'draft', 'dinamis'),
       ($3, 'banjir', 'Banjir lama Aceh Besar', now(), '1106', 'Aceh Besar', 'aktif', 'statis')`,
    [ID.kejadianBesar, ID.kejadianSelatan, ID.kejadianStatis],
  );
  await q(
    `insert into public.kejadian_korban (id, kejadian_id, nama_enc, kondisi)
     values ($1, $2, 'enc:a', 'meninggal'), ($3, $4, 'enc:b', 'hilang')`,
    [ID.korbanBesar, ID.kejadianBesar, ID.korbanSelatan, ID.kejadianSelatan],
  );

  await q(
    `insert into public.laporan_pelapor (id, nama_enc, nik_hash, nik_enc, telepon_enc)
     values ($1, 'enc:n1', 'h1', 'enc:k1', 'enc:t1'), ($2, 'enc:n2', 'h2', 'enc:k2', 'enc:t2')`,
    [ID.pelaporBesar, ID.pelaporBanda],
  );
  await q(
    `insert into public.laporan_kejadian
       (id, nomor_laporan, pelapor_id, jenis_bencana, status, latitude, longitude, kabupaten_kota, tampil_di_peta)
     values
       ($1, 'LK-UJI-1', $2, 'banjir', 'submitted', 5.4, 95.4, 'Aceh Besar', false),
       ($3, 'LK-UJI-2', $4, 'banjir', 'approved', 5.55, 95.32, 'Banda Aceh', true)`,
    [ID.laporanBesar, ID.pelaporBesar, ID.laporanBanda, ID.pelaporBanda],
  );

  await q("insert into public.pkd_tahun (id, tahun) values ($1, 2099)", [ID.tahun]);
  await q(
    `insert into public.pkd_tugas (id, tahun_id, kode_desa_kelurahan, kode_kabupaten, kabupaten, status)
     values ($1, $3, '1106012001', '1106', 'Aceh Besar', 'draft'),
            ($2, $3, '1101012001', '1101', 'Aceh Selatan', 'final')`,
    [ID.tugasDesa, ID.tugasLain, ID.tahun],
  );

  await q(
    `insert into public.overlay_calon_kejadian
       (id, source, layer_key, external_id, nama_sinyal, kode_kabupaten, kabupaten, latitude, longitude, sumber_label, asal_buat)
     values
       ($1, 'bmkg', 'gempa', 'x1', 'Gempa M5', '11.06', 'Aceh Besar', 5.4, 95.4, 'BMKG', 'otomatis'),
       ($2, 'bmkg', 'gempa', 'x2', 'Gempa M4', '1101', 'Aceh Selatan', 3.2, 97.2, 'BMKG', 'otomatis')`,
    [ID.calonBesar, ID.calonSelatan],
  );

  await q("insert into public.daily_brief_subscribers (phone_enc, name, status) values ('enc:62812', 'Uji', 'active')");

  await q(
    `insert into public.reports (id, topic, description, longitude, latitude, consent_map_display, status)
     values ($1, 'banjir', 'Air naik setinggi lutut', 95.4, 5.4, true, 'published'),
            ($2, 'banjir', 'Belum ditinjau moderator', 95.4, 5.4, true, 'queued')`,
    [ID.reportTerbit, ID.reportAntre],
  );

  await q(
    `insert into public.nomor_penting (id, kategori, nama, telepon, kode_kabupaten, kabupaten)
     values ($1, 'bpbd', 'BPBD Aceh Besar', '0651', '1106', 'Aceh Besar'),
            ($2, 'bpbd', 'BPBA', '0651', null, null)`,
    [ID.nomorBesar, ID.nomorProvinsi],
  );
}
