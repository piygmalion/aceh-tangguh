# Ikut mengembangkan SIK Aceh

Terima kasih sudah mau membantu. Aplikasi ini dipakai untuk informasi bencana, jadi kami lebih memilih perubahan kecil yang jelas daripada perubahan besar yang sulit diperiksa.

## Alur kerja

1. Buat cabang dari `main` terbaru.
2. Kerjakan perubahan Anda, lalu jalankan `npm run lint`, `npm run typecheck`, dan `npm test`. CI menjalankan hal yang sama ditambah gerbang cakupan 85% (`npm run test:cakupan`), build, uji RLS, dan uji E2E, jadi lebih cepat kalau gagalnya ketahuan di laptop. Kalau Anda menyentuh logika di `src/lib/`, tambahkan tesnya agar cakupan tidak turun.
3. Kalau Anda mengubah tampilan, buka halaman yang terdampak dalam kedua bahasa (`/id/...` dan `/en/...`). Periksa juga keadaan kosong dan keadaan gagal, bukan hanya keadaan normal.
4. Buka pull request. Judul dan deskripsi ditulis dalam Bahasa Indonesia.
5. Pemilik repo yang melakukan merge. Jangan merge PR sendiri dan jangan menyalakan auto-merge.

Setiap PR mendapat URL pratinjau dari Vercel. Tautan itu cara termudah bagi peninjau untuk melihat hasilnya.

## Teks antarmuka

Semua teks yang dibaca pengguna ada di `messages/id.json` dan `messages/en.json`. Tambahkan kunci di kedua berkas sekaligus. Merek di layar ditulis **SIK Aceh**, juga di versi Inggris. Rincian merek ada di `AGENTS.md` bagian "Merek tampilan".

## Database

Skema ada di `supabase/migrations/`. Migrasi yang sudah ada tidak pernah disunting. Perubahan skema selalu berupa berkas baru, dan nama berkasnya harus sama dengan versi yang tercatat di produksi. Cara menamai dan mencatatnya dijelaskan di [`supabase/README.md`](supabase/README.md). Migrasi baru perlu persetujuan pemilik di PR sebelum diterapkan. Kalau migrasi mengubah kebijakan RLS, perbarui juga snapshot kebijakan dengan `PERBARUI_SNAPSHOT=1 npm run test:db`, atau job "RLS dan RPC" di CI akan gagal.

## Data bencana

Beberapa hal tidak boleh dikarang, walaupun terasa praktis untuk mengisi kekosongan:

- kode perangkat Tatonas,
- zona Kawasan Rawan Bencana (KRB),
- angka korban dan dampak.

Kalau sumber data gagal, tampilkan bahwa data tidak tersedia. FeatureCollection kosong karena sumber gagal bukan keberhasilan. Batas wilayah Aceh memakai poligon administratif, bukan kotak koordinat.

Jangan menghapus fixture, isi `data/`, ubin PMTiles yang sudah di-commit, atau berkas `*.db`. Berkas `data/sik/sik_aceh.db` tidak masuk git.

## Rahasia

Nama variabel env ada di `.env.example`, nilainya tidak pernah masuk git. `SUPABASE_SERVICE_ROLE_KEY` dan token cron hanya dipakai di server. Panduan deploy dan env Vercel ada di [`docs/vercel.md`](docs/vercel.md).

## Dokumentasi lain

Peta dokumentasi ada di [`docs/README.md`](docs/README.md).
