# SIK Aceh

SIK Aceh (Sistem Informasi Kebencanaan Aceh) adalah aplikasi web untuk Pemerintah Aceh. Warga dan petugas bisa melihat peta bahaya, membaca peringatan dini, dan melaporkan kejadian bencana di satu tempat. Staf BPBA dan kabupaten/kota memakai konsol admin untuk memeriksa laporan dan mengelola data.

Situs publik: <https://aceh-tangguh.vercel.app>

Nama repositori dan paket masih `aceh-tangguh`, nama proyek sebelum aplikasi diberi merek SIK Aceh. Nama lama itu sengaja dibiarkan di domain, nama paket, dan konfigurasi Vercel.

## Mulai dalam lima menit

Anda butuh Node 22 (lihat `.nvmrc`) dan npm.

```bash
npm ci
npm run dev
```

Lalu buka <http://localhost:3000/id> (Bahasa Indonesia) atau <http://localhost:3000/en> (Inggris).

Aplikasi bisa jalan tanpa berkas env. Kalau Supabase belum dipasang, data dibaca dari fixture di `public/fixtures`, jadi peta dan halaman publik tetap tampil. Untuk konsol admin dan kirim laporan, salin `.env.example` menjadi `.env.local` lalu isi nilainya. Jangan pernah meng-commit `.env.local` atau kunci apa pun.

Perintah lain yang sering dipakai:

```bash
npm run lint          # ESLint
npm run typecheck     # tsc --noEmit
npm test              # uji node:test di src/lib, src/app/api, dan scripts
npm run test:cakupan  # uji yang sama plus gerbang cakupan 85% untuk src/lib
npm run build         # build produksi
npm run test:db       # uji RLS dan RPC, butuh Postgres lokal (lihat supabase/README.md)
npm run test:e2e      # uji Playwright + axe di e2e/, butuh build
```

CI menjalankan lint, typecheck, `test:cakupan`, build, uji RLS, dan uji E2E di setiap pull request. Semua job itu harus hijau sebelum merge.

## Cara kerjanya

Aplikasinya Next.js 16 (App Router) yang di-deploy ke Vercel, region Singapura. Setiap halaman berada di bawah prefiks bahasa, `/id/...` atau `/en/...`. Teks antarmuka ada di `messages/id.json` dan `messages/en.json`, dan nama path per bahasa diatur di `src/i18n/routing.ts`.

Data kejadian, laporan warga, dan publikasi disimpan di Supabase. Geometri tidak disimpan di database: batas wilayah dan titik ada sebagai GeoJSON di `public/fixtures`, sedangkan peta dasar dan lapisan besar berupa berkas PMTiles di `public/tiles`. Peta digambar dengan MapLibre.

Data dari luar diperbarui secara berkala. Lapisan peringatan langsung, cache cuaca, Daily Brief, dan pembersihan media laporan dijadwalkan `pg_cron` di Supabase, dengan GitHub Actions sebagai cadangan. DIBI, SiPongi, dan ubin peta diperbarui GitHub Actions, lihat `.github/workflows/`. Vercel sendiri tidak menjalankan cron. Workflow `pantau-kesegaran.yml` memeriksa tiap 30 menit apakah data itu masih segar menurut ambang SRS KNF-KIN-8; run yang merah berarti ada sumber basi. Jadwal lengkapnya ada di [`docs/vercel.md`](docs/vercel.md) bagian 4.

## Isi repositori

| Folder | Isi |
| --- | --- |
| `src/app/[locale]/` | Halaman. Folder `admin/` berisi konsol staf |
| `src/app/api/` | Rute API (tanpa prefiks bahasa) |
| `src/components/`, `src/hooks/` | Komponen React dan hook |
| `src/lib/` | Logika: pemuat data, aturan peta, keamanan, integrasi sumber luar. Sebagian besar uji ada di sini sebagai `*.test.ts` |
| `messages/` | Teks antarmuka Indonesia dan Inggris |
| `public/fixtures/`, `public/tiles/` | GeoJSON dan PMTiles yang dipakai peta |
| `data/` | Data kerja yang bukan untuk publik, misalnya fixture staf |
| `scripts/` | Skrip impor data, pembuatan ubin peta, dan penyegaran cuaca |
| `supabase/migrations/` | Skema database. Lihat `supabase/README.md` sebelum menambah migrasi |
| `supabase/tests/` | Uji RLS dan RPC di Postgres lokal |
| `e2e/` | Uji end-to-end Playwright dan aksesibilitas (axe) |
| `docs/` | Dokumentasi. Mulai dari [`docs/README.md`](docs/README.md) |
| `security/` | Daftar rute publik dan aturan uji keamanan. Sebagian dibaca oleh uji otomatis |

## Halaman utama

- `/id` beranda, `/id/peta` peta interaktif, `/id/lapor` formulir laporan warga
- `/id/data-bencana`, `/id/analisis-data`, `/id/sumber-data`, `/id/metodologi`
- `/id/admin` konsol staf (masuk lewat `/id/admin/login`)

Daftar lengkap halaman dan API ada di [`security/attack-surface.md`](security/attack-surface.md).

## Ikut mengembangkan

Baca [`CONTRIBUTING.md`](CONTRIBUTING.md) sebelum membuka pull request. Isinya singkat: cara kerja cabang dan PR, aturan migrasi, dan beberapa hal tentang data bencana yang tidak boleh ditebak.

Masalah keamanan dilaporkan sesuai [`SECURITY.md`](SECURITY.md), bukan lewat issue publik.

Repo ini juga dikerjakan dengan bantuan agen AI. Instruksi untuk mereka ada di [`AGENTS.md`](AGENTS.md) dan `.cursor/`.

## Lisensi

Kode sumber Aceh Tangguh dirilis di bawah [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0-only). Setiap turunan, termasuk yang dijalankan sebagai layanan web, wajib membuka kode sumbernya dengan lisensi yang sama. Data dari instansi tetap mengikuti lisensi dan atribusi sumber aslinya.
