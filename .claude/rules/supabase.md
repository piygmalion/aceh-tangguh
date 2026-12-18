---
paths:
  - "supabase/**"
  - "src/app/api/**"
  - "src/lib/supabase/**"
  - "src/lib/auth/**"
  - "src/test/**"
---

# Supabase dan API

- Satu proyek Supabase (`whojoxrbcdyotrpolgav`) melayani produksi dan semua pratinjau. Anggap setiap kueri tulis ke URL itu sebagai perubahan produksi.
- Migrasi yang sudah ada tidak disunting. Berkas SQL baru hanya dengan persetujuan tertulis pemilik di tugas dan PR. Nama berkas `<versi>_<nama>.sql` mengikuti `supabase/README.md`.
- Perubahan produksi diserahkan sebagai berkas SQL siap jalan untuk SQL Editor, lengkap dengan kueri cek sebelum dan sesudah. Jangan menjalankan `apply_migration`, `supabase db push`, atau SQL tulis ke produksi tanpa GO pemilik pada giliran itu.
- Fungsi `SECURITY DEFINER` baru: setel `search_path`, cabut `EXECUTE` dari `anon` dan `public`, lalu beri hanya ke peran yang butuh. Dua fungsi impor lama pernah lolos ke `anon`.
- Tabel baru wajib RLS aktif dan punya kebijakan eksplisit. Uji RLS/RPC ada di `supabase/tests/` (`npm run test:db`, butuh `DATABASE_URL_TEST`).
- Tes route API berada di samping `route.ts` dan memakai harness `src/test/route.ts` dengan klien Supabase palsu. Bila skema berubah, perbarui snapshot dengan `PERBARUI_SNAPSHOT=1 npm run test:db`, jangan menyunting `skema-kolom.json` dengan tangan.
- PII pelapor (nama, telepon) tidak boleh keluar di respons publik, log, atau ringkasan. `SUPABASE_SERVICE_ROLE_KEY` hanya di server.
