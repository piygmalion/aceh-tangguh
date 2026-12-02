# Keamanan

SIK Aceh menyimpan data pribadi warga dalam laporan bencana, seperti NIK, nomor telepon, dan nama. Karena itu kebocoran kecil pun berdampak nyata bagi orang yang melapor.

## Melaporkan kerentanan

Kirim email ke pemilik repositori. Jangan membuka issue publik di GitHub untuk rahasia yang bocor, celah RLS, atau kebocoran data pribadi.

## Daftar periksa sebelum produksi

1. Pastikan migrasi `supabase/migrations/20260825063415_harden_laporan_rls.sql` dan `20260825063427_harden_laporan_auth_select.sql` sudah diterapkan. Keduanya mencegah pengguna anonim menulis baris laporan dan mencegah JWT pengguna terautentikasi membaca kolom data pribadi.
2. `SUPABASE_SERVICE_ROLE_KEY` hanya dipasang di server Node. Jangan pernah memasukkannya ke variabel `NEXT_PUBLIC_*` atau ke build statis.
3. Isi `LAPORAN_PII_KEY` (64 karakter heksadesimal) dan `LAPORAN_PII_SALT` dengan nilai yang bukan bawaan.
4. Isi `LAPORAN_CRON_SECRET` dan `WEATHER_CRON_SECRET` dengan token Bearer acak. `WEATHER_INOVASI_CRON_SECRET` adalah token terpisah (opsional) untuk `POST /api/weather/inovasi/refresh`. Jangan memakai ulang token cuaca resmi untuk itu.
5. Bila Supabase dan laporan aktif, pasang Upstash (lewat Vercel Marketplace, yang mengisi `KV_REST_API_URL` dan `KV_REST_API_TOKEN`, atau manual dengan `UPSTASH_REDIS_REST_URL` dan `UPSTASH_REDIS_REST_TOKEN`) agar pembatasan laju untuk POST publik berlaku di semua instance. Tanpa Upstash, POST memakai penghitung Postgres `rate_limit_hit`, lalu pembatas di memori, sehingga laporan tetap bisa dikirim. Setel `RATE_LIMIT_REQUIRE_UPSTASH=1` kalau Anda lebih suka POST ditolak dengan 503 saat penghitung terdistribusi tidak ada.
6. Jangan meng-commit `.env.local` atau folder `.data/`.

Untuk memeriksa laporan, RLS, dan env sekaligus:

```bash
npm run verify:laporan
```

Server Node juga memeriksa rahasia produksi yang wajib saat mulai berjalan (`src/instrumentation.ts`).

Peta publik dan API GET tidak boleh mengembalikan kolom pelapor atau `jawaban_json` mentah.

## Uji penetrasi resmi (Strix Cloud)

Uji penetrasi aplikasi ini hanya memakai **Strix Cloud**, hanya terhadap repositori ini dan host **staging yang terisolasi**. Jangan arahkan pemindai ke Vercel produksi atau proyek Supabase produksi, karena di sana ada data pribadi warga.

Panduan operator ada di `docs/security/strix.md`, aturan pengujian di `security/strix-instructions.md`, dan status baseline di `security/strix-baseline.md`.

Jangan membuka issue publik untuk hasil pemindaian yang memuat rahasia, celah RLS, atau data pribadi. Simpan buktinya di dasbor Strix, dan jangan meng-commit eksploit atau folder `strix_runs/`.
