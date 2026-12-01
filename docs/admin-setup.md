# Menyiapkan konsol staf

Konsol staf ada di `/id/admin` (dan `/en/admin`). Antarmukanya hanya butuh `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`. **Jangan masukkan `SUPABASE_SERVICE_ROLE_KEY` ke bundel browser.** Kunci service role memang diperlukan di server Node untuk menulis laporan warga, lihat [laporan-production.md](laporan-production.md).

Repo ini tidak membuat akun Auth atau kata sandi apa pun secara otomatis.

## 1. Pastikan migrasi sudah diterapkan

Di proyek produksi (`whojoxrbcdyotrpolgav`) semua migrasi sudah berlaku. Untuk proyek Supabase baru, terapkan seluruh isi `supabase/migrations/` secara berurutan. Aturan nama dan cara mencatatnya ada di [`../supabase/README.md`](../supabase/README.md).

Migrasi yang paling penting untuk konsol staf:

1. `20260823110058_admin_auth.sql` membuat `admin_profiles`, fungsi bantu untuk staf, dan RLS. Laporan publik hanya bisa dibaca bila sudah terbit dan ada persetujuan pelapor, sedangkan staf bisa membaca dan memperbarui semuanya.
2. `20260831133536_sik_operasional.sql` menambahkan peran SIK, kejadian operasional, kaji cepat, logistik, PKD, rehab-rekon, dan nomor penting.
3. `20260831144754_juklak_pelaporan.sql` menambahkan KIB, fase dinamis dan statis, formulir Lampiran I, dan 13 jenis laporan warga.

## 2. Buat akun `super_admin` pertama

1. Di Supabase, buka **Authentication → Users** dan buat pengguna dengan email dan kata sandi. Salin UUID-nya.
2. Di SQL Editor, tambahkan profilnya. Langkah ini harus dijalankan sebagai service role atau postgres karena tidak ada kebijakan insert untuk pengguna terautentikasi.

```sql
insert into public.admin_profiles (user_id, role, display_name)
values ('00000000-0000-0000-0000-000000000000', 'super_admin', 'Nama staf');
```

Ganti UUID dan nama tampilannya. Untuk moderator laporan, pakai `role = 'admin'`.

Jangan memakai kata sandi bawaan seperti `password`.

## 3. Masuk

Buka `/id/admin/login` (atau tombol **Masuk** di bilah navigasi) dengan email dan kata sandi tadi.

| Peran | Akses |
| --- | --- |
| `super_admin` | Pusdalops BPBA: semua modul SIK, CMS, editor tabel, dan kelola pengguna |
| `admin` / `admin_provinsi` | Operator provinsi: ringkasan, moderasi, kejadian operasional, logistik, Destana, rehab, layanan publik. `admin` adalah nama lama yang tetap didukung |
| `admin_kabkota` | Sama seperti operator provinsi, tetapi terbatas pada `kode_kabupaten` miliknya |
| `admin_desa` | Profil desa dan PKD mandiri (`kode_desa_kelurahan`) |
| `penilai_pkd` | Evaluasi dan verifikasi PKD |
| `admin_rr` | Rehab-rekon per kejadian |
| Sudah masuk, belum punya profil | Diarahkan ke `/admin/denied` |
| Belum masuk | Diarahkan ke `/admin/login` |

## Skrip satu kali

Kalau nanti Anda menambah skrip untuk mengisi data awal, jalankan hanya dengan `SUPABASE_SERVICE_ROLE_KEY` dan jauhkan dari bundel browser. API saat aplikasi berjalan selalu bertindak sebagai pengguna yang sedang masuk (JWT miliknya ditambah kunci anon).
