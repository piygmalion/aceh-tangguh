# Aturan repo aceh-tangguh untuk review

Sumber: `AGENTS.md`, `.cursor/rules/guardrails.mdc`, `docs/agents/00-protokol.md`, `supabase/README.md`. Bila berkas itu berubah di `main`, berkas itu yang menang; baca ulang di checkout bila ragu.

## Guardrail (pelanggaran = blokir, kecuali deskripsi PR memuat persetujuan tertulis pemilik)

- **Domain** `https://aceh-tangguh.vercel.app`, `SITE_ORIGIN` (`src/app/[locale]/layout.tsx`), `PRODUCTION_SITE_ORIGIN` (`src/lib/auth/email-invite.ts`) tidak berubah.
- **Nama variabel lingkungan** di `.env.example`, `.env.production`, `docs/vercel.md` tidak berubah. Tidak ada `STATIC_EXPORT`, `GITHUB_PAGES`, `NEXT_PUBLIC_BASE_PATH`.
- **Migrasi**: berkas lama di `supabase/migrations/` tidak disunting. Berkas SQL baru butuh persetujuan di PR. Nama berkas `<versi>_<nama>.sql` harus sama dengan versi di riwayat produksi (`supabase/README.md`); versi 8 digit `YYYYMMDD_` untuk berkas baru adalah tanda bahaya (pernah memicu drift migrasi dan check `Supabase Preview` merah).
- **Nama rute**: `pathnames` di `src/i18n/routing.ts` dan path di `src/app/api/` tidak berubah.
- **`vercel.json`** dan pengaturan deploy (instal, build, region `sin1`) tidak berubah.
- **Secret** tidak ter-commit: `.env.local`, `SUPABASE_SERVICE_ROLE_KEY`, kunci PII, token cron, kunci API. `.env.production` hanya kunci anon publik.
- **Berkas data** tidak dihapus: `public/fixtures/`, `public/tiles/`, `data/`, `public/media/`, `*.db`, `*.sqlite`. Kredit `public/media/CREDITS.md` tidak berubah.
- **Data tidak dikarang**: kode perangkat Tatonas, zona KRB I/II/III, angka korban/dampak, angka DIBI. Angka harus berasal dari sumber yang disebut.
- **Merge/auto-merge** tidak dinyalakan oleh workflow atau skrip. Notifikasi PR ke WhatsApp tetap mati.
- Tidak ada POST ke sistem nasional BNPB; tidak membuka P2 Juklak.

## Perilaku data (pelanggaran biasanya blokir)

- Sumber gagal, tantangan Cloudflare, atau format berubah harus **gagal**, bukan kosong. FeatureCollection kosong saat sumber gagal bukan keberhasilan. Rute overlay membalas 503 bila lapisan gagal.
- Data basi harus ditandai basi (SRS KNF-AND-2, ambang KNF-KIN-8 di `src/lib/pantau/kesegaran.ts`). Mengubah ambang tanpa mengubah SRS = blokir.
- Batas administratif Aceh dari geometri, bukan bbox.
- `sik_aceh.db`, id `sik-aceh`, prefiks `SIK-` tidak ditulis ulang.

## Merek dan bahasa

- Teks tampilan memakai **SIK Aceh**; bahasa Inggris tidak menerjemahkan merek. Descriptor "Aceh Disaster Information System" hanya di footer dan meta `en`.
- Setiap kunci baru di `messages/id.json` harus punya padanan di `messages/en.json` (temuan penting bila tertinggal).
- Judul dan deskripsi PR dalam Bahasa Indonesia (saran bila tidak).

## Visual (Peudeung v2, `docs/pengembangan/visual/SPEK-TERKUNCI.md`)

- Tanpa webfont baru; Plus Jakarta Sans saja. Lantai huruf 13px.
- Warna status peta: aman `#10b981`, waspada `#fbbf24`, siaga `#f97316`, awas `#c8102e`. Konstanta data forest/gold/orange tidak di-alias.
- Perubahan token warna atau huruf tanpa menyebut SPEK = penting.

## Tes dan CI

- Perubahan kode harus lulus `npm run lint`, `npm run typecheck`, `npm test` (job `Quality` di `.github/workflows/ci.yml`).
- `npm run test:cakupan`: cakupan baris `src/lib` minimal 85%, dan berkas lib baru wajib punya tes.
- Tes route API berada di samping `route.ts` (`route.test.ts`) memakai harness `src/test/route.ts`; kolom divalidasi terhadap `src/test/skema-kolom.json`. Kolom baru tanpa snapshot skema diperbarui = penting.
- Parser sumber eksternal baru wajib tes kontrak di `src/lib/sumber-eksternal.test.ts` dengan fixture di `src/test/fixtures/sumber/`.
- Alur E2E yang menulis data hanya lewat `e2e-preview.yml` dengan `E2E_IZINKAN_TULIS=1` terhadap Supabase non-produksi.
