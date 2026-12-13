# Daftar periksa keamanan SIK Aceh

Dipakai saat PR menyentuh API, basis data, auth, unggah, laporan warga, atau workflow. Setiap temuan harus punya skenario serangan konkret.

## Supabase dan RLS

- Tabel baru: `enable row level security` ada, kebijakan SELECT/INSERT/UPDATE/DELETE eksplisit. Anon hanya boleh membaca yang memang publik.
- Fungsi `security definer`: `set search_path` terkunci, hak `execute` dicabut dari `public`/`anon` bila menulis (`revoke ... from public, anon, authenticated`). Pola gagal yang pernah terjadi: RPC impor dan staging `_tmp_*` bisa dipanggil anon.
- SQL dinamis di fungsi (`execute format(...)`) memakai `%I`/`%L`, bukan penggabungan teks. Pernah ada SQL injection di RPC staging.
- Pemeriksaan peran memakai helper yang ada (`is_super_admin`, `is_staff`, `is_ops`, `is_walidata`, cakupan kab `matchesKabScope`). Jangan merevoke helper itu. Cakupan kab harus fail-closed: baris tanpa kode kab tidak boleh terbaca admin kab lain.
- Data turunan kejadian draf tidak boleh terbaca publik (lihat migrasi RLS kejadian turunan).
- `SUPABASE_SERVICE_ROLE_KEY` hanya di server (`createServiceClient`), tidak pernah di komponen klien atau `NEXT_PUBLIC_*`.

## Rute API (`src/app/api/**`)

- Rute staf/admin menjawab 401 tanpa sesi dan 403 untuk peran salah; urutan validasi sebelum efek samping (pernah ada PATCH yang menangguhkan pengguna sebelum validasi).
- Input divalidasi Zod; ukuran dibatasi; id dari URL tidak dipercaya.
- Rute cron memeriksa secret dengan perbandingan waktu-konstan dan nilai di-`btrim`. Secret tidak dicatat di log.
- Respons tidak membocorkan PII pelapor (nomor HP, email, alamat) ke publik. Kontak di utas laporan disensor.
- Unggah berkas: cek tanda tangan isi (magic bytes), bukan hanya ekstensi/MIME; `ftyp` harus brand yang diizinkan. Batas ukuran dan jenis.

## Laporan warga dan PII

- Persetujuan (consent) sebelum menyimpan data pribadi. Data pelapor yatim (orphan) dibersihkan.
- Kunci PII (`laporan:pii-key`) hanya di server.

## Workflow GitHub (`.github/workflows/**`)

- `permissions` minimum. `pull_request_target` dengan checkout kode PR = blokir.
- Secret tidak di-`echo`. Input `workflow_dispatch` tidak diinterpolasi langsung ke `run:` (injeksi skrip); lewatkan via `env`.
- Workflow yang commit ke `main` memvalidasi isi fixture sebelum commit (pola di `dibi-refresh.yml`, `sipongi-refresh.yml`).

## Dependensi

- Paket baru: dari registri resmi, versi dipin oleh lockfile, tidak ada skrip `postinstall` mencurigakan. Lompatan versi mayor perlu disebut.
