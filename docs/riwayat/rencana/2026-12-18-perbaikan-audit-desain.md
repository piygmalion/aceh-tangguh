# Perbaikan Audit Desain Frontend: Rencana Implementasi

> **For agentic workers:** Implement only after Pak Pygmalion reviews this plan. Steps use checkbox (`- [ ]`) syntax for tracking. Do not merge, deploy, or push to `main`. If this plan conflicts with `AGENTS.md`, `AGENTS.md` wins. Do not invoke subagents unless the owner asks.

**Tujuan:** Menutup 21 temuan audit kegunaan 18 Desember 2026 lewat delapan PR kecil (D1–D8) dan empat keputusan pemilik (K1–K4), dengan urutan yang mendahulukan kebutuhan warga saat darurat.

**Arsitektur:** Setiap PR berangkat dari `main`, menyentuh satu kelompok temuan, dan membawa tes sumber (`src/lib/*.test.ts`, gaya `beranda-produksi.test.ts`: baca berkas, `assert.match`) ditambah tes unit untuk util baru di `src/lib/`. Tidak ada perubahan skema, rute, env, atau `vercel.json`. Semua teks baru lewat `next-intl` (`messages/id.json` dan `messages/en.json`).

**Stack:** Next.js 16.5, React 19, next-intl 4, Tailwind 3, TanStack Query, komponen `src/components/ui/*` (shadcn: `breadcrumb`, `empty`, `skeleton`, `button`).

**Spesifikasi:** Laporan audit https://claude.ai/artifact/LQTf3Ea2BfRCzCJKgiYj4B (nomor temuan #1–#21 di bawah merujuk ke laporan itu). Tangkapan layar: folder proyek `audit-desain-frontend-2026-12-18/`. Skill: `.claude/skills/frontend-design-audit/` (PR #257).

## Batasan global

- Token warna hanya dari `src/app/globals.css`. Oranye `--aksi` `#993808` untuk aksi dan status Siaga saja; `--merah-peudeung` hanya untuk Awas/bahaya. Tanpa webfont baru, lantai teks 13px (`--type-floor`).
- Teks yang pengguna baca lewat `next-intl`, id dan en sekaligus. Merek tampilan **SIK Aceh**.
- Sumber gagal tidak boleh tampil sebagai "kosong" atau "tidak ada".
- Jangan mengarang nomor telepon, angka korban, kode Tatonas, atau zona KRB. Nomor Pusdalops BPBA hanya dari pemilik.
- Lint tidak boleh menambah peringatan (`--max-warnings`). Pelanggaran axe `serious`/`critical` menggagalkan e2e.
- Uji di produksi atau preview hanya membaca halaman. Jangan mengirim formulir lapor, pelatihan, atau masuk staf (preview memakai Supabase produksi).
- Setiap PR: `/verifikasi` (lint, typecheck, test), buka rute terdampak di `/id/...` dan `/en/...` desktop 1440 dan ponsel 390, tangkapan layar sebelum dan sesudah di deskripsi PR.

## Fokus tinjauan

1. **API nomor penting gagal atau lambat:** halaman harus menulis "sedang memuat" lalu "gagal dimuat, coba lagi", bukan "belum ada nomor". Diuji di Tugas D1.
2. **Nomor telepon berformat aneh** (spasi, tanda kurung, `+62`, dua nomor dalam satu sel): `tel:` hanya berisi digit dan `+`, tampilan tidak kehilangan digit. Diuji di D1 (`normalisasiTelepon`).
3. **`hari_tanggal` yang bukan tanggal** ("November-Desember 2025", "Juni 2024"): harus tampil apa adanya, hanya pola `Hari, YYYY-MM-DD` yang diformat ulang. Diuji di D5 (`formatHariTanggal`).
4. **Halaman tanpa terjemahan judul** di `en`: judul tab tidak boleh jatuh ke kunci mentah. Diuji di D2 (semua kunci `meta.*` ada di kedua berkas pesan).
5. **Maskot di layar sempit 320px**: tidak menutupi tombol "Lanjut" formulir lapor atau kontrol peta. Diuji di D8 (atribut `data-guide-hidden` pada rute lapor dan peta) dan dicek manual di 320px.

---

## Tahap 0: Keputusan pemilik (sebelum D7 dan Tahap 3)

| Kode | Pertanyaan | Pilihan yang disarankan | Membuka |
| --- | --- | --- | --- |
| K1 | Urutan beranda (#1) | Kembali ke urutan yang disetujui 2 Desember: hero, PeringatanBento, LaporCta, CuacaStrip, DataHero, RisikoLadder, Fitur, Tentang, Berita, SumberPanel, MasukCta | T1 |
| K2 | Tema bawaan (#16) | Ikuti `prefers-color-scheme` bila belum ada pilihan tersimpan | T2 |
| K3 | Teks "Pusdalops belum ada" di strip atas (#15) | Ganti menjadi tautan "Nomor lain" ke `/nomor-penting` sampai nomor Pusdalops BPBA dikonfirmasi | D1 |
| K4 | Tautan Google Sheets "Internal operational dataset" di Sumber data (#3) | Hapus `href` dari entri publik bila tidak boleh dibagikan | D3 |

PR #257 (pemasangan skill dan rencana ini) perlu di-merge agar skill tersedia di sesi berikutnya. Tidak memblokir D1–D6.

## Tahap 1: Perbaikan cepat berisiko rendah

### Tugas D1: Nomor penting bisa ditekan, disaring, dan jujur saat gagal (#2, #15, #18)

**Berkas:**
- Buat: `src/lib/telepon.ts`, `src/lib/telepon.test.ts`
- Ubah: `src/components/sik/NomorPentingList.tsx`, `src/components/EmergencyStrip.tsx` (setelah K3), `messages/id.json`, `messages/en.json` (`nomorPentingPublic.loading`, `.error`, `.retry`, `.filterLabel`, `.filterAll`, `.callAria`)
- Tes: `src/lib/nomor-penting-publik.test.ts`

**Antarmuka:**
- Menghasilkan: `normalisasiTelepon(raw: string): { tampil: string; tel: string | null }` dan `kelompokkanPerWilayah(items: NomorItem[], kabupaten: string | null): NomorItem[]` (nasional dan provinsi, yakni `kabupaten === null`, selalu disertakan dan tampil di depan).

- [ ] **Langkah 1: Tes gagal untuk util.** `telepon.test.ts`: `normalisasiTelepon("065621026")` → `{ tampil: "0656-21026", tel: "065621026" }`; `"(0651) 34783"` → `{ tampil: "0651-34783", tel: "065134783" }`; `"085223150090"` → `{ tampil: "0852-2315-0090", tel: "085223150090" }`; `"112"` → `{ tampil: "112", tel: "112" }`; `"+62 651 34783"` → `tel: "+6265134783"`; `""` → `{ tampil: "", tel: null }`. `kelompokkanPerWilayah` dengan `kabupaten = "Aceh Besar"` mengembalikan baris nasional lebih dulu, lalu hanya baris Aceh Besar.
- [ ] **Langkah 2:** `npm test` → gagal karena modul belum ada.
- [ ] **Langkah 3: Implementasi `src/lib/telepon.ts`.** Format kode area 4 digit untuk awalan `06xx`, 4-4-4 untuk seluler `08`, sisanya digit apa adanya. Jangan membuang digit.
- [ ] **Langkah 4: Tes sumber gagal** di `nomor-penting-publik.test.ts`: `NomorPentingList.tsx` memuat `href={\`tel:`, `isError`, `isPending`, dan tidak lagi menampilkan `t("empty")` saat `isPending` atau `isError`; ada `<select` berlabel `filterLabel`.
- [ ] **Langkah 5: Implementasi komponen.** Pakai `Skeleton` saat memuat (pola `DestanaPublicList.tsx`), `Empty` + tombol `refetch` saat gagal, `empty` hanya bila sukses dan 0 baris. Nomor dibungkus `<a href={tel}>` dengan `aria-label={t("callAria", { nama })}`, target sentuh minimal 44px. Pemilih kabupaten dari nilai unik `kabupaten`.
- [ ] **Langkah 6 (setelah K3):** `EmergencyStrip.tsx` mengganti teks `emergencyMissing` dengan `Link` ke `/nomor-penting`. Perbarui tes strip yang ada bila ada yang mengunci teks lama.
- [ ] **Langkah 7:** `npm run lint && npm run typecheck && npm test` lulus; cek `/id/nomor-penting` dan `/en/emergency-contacts` di 390px, matikan jaringan di DevTools untuk melihat keadaan gagal.
- [ ] **Langkah 8: Commit dan buka PR** "fix(nomor-penting): nomor bisa ditekan, saring kabupaten, keadaan gagal".

### Tugas D2: Judul tab, remah roti bersama, halaman 404 (#8, #9, #10)

**Berkas:**
- Buat: `src/components/RemahRoti.tsx`, `src/app/[locale]/not-found.tsx`
- Ubah: `page.tsx` di `data-bencana`, `analisis-data`, `publikasi`, `sumber-data`, `metodologi`, `destana`, `nomor-penting`, `pelatihan`, `mitra`, `lapor`, `lapor/kejadian`, `lapor/penanganan`, `peta`; `src/app/not-found.tsx` (tetap sebagai cadangan tanpa locale, tambah gaya dasar); `messages/*.json` (`meta.<halaman>`, `notFound.*`)
- Tes: `src/lib/judul-dan-remah-roti.test.ts`

**Antarmuka:**
- Menghasilkan: `<RemahRoti items={Array<{ href?: AppPathname; label: string }>} />`, membungkus `ui/breadcrumb.tsx`; item terakhir tanpa `href` dan ber-`aria-current="page"`. Pemisah satu jenis (ikon `ChevronRight` bawaan komponen).

- [ ] **Langkah 1: Tes gagal.** Untuk setiap halaman di daftar: berkas mengekspor `generateMetadata` yang memanggil `getTranslations` dengan `meta`; berkas memakai `<RemahRoti`; tidak ada lagi `hover:text-[var(--primary)]">` remah roti buatan tangan. Semua kunci `meta.*` ada di `id.json` dan `en.json`. `src/app/[locale]/not-found.tsx` ada dan memuat `SiteNav`, tautan ke `/peta`, `/lapor`, `/nomor-penting`.
- [ ] **Langkah 2:** `npm test` → gagal.
- [ ] **Langkah 3: Buat `RemahRoti.tsx`** dan pasang di semua halaman dengan induk yang benar: Tabel Kejadian = Beranda › Data › Tabel kejadian; Analisis = Beranda › Data › Analisis; Publikasi = Beranda › Data › Publikasi; Sumber data = Beranda › Sumber data; Metodologi = Beranda › Sumber data › Metodologi; Destana, Nomor penting, Pelatihan, Mitra = Beranda › Siaga › halaman; Lapor = Beranda › Lapor › formulir.
- [ ] **Langkah 4: `generateMetadata`** per halaman mengembalikan `{ title: t("meta.<halaman>") }`; template `%s · SIK Aceh` di `layout.tsx:42` sudah menambah merek.
- [ ] **Langkah 5: 404 berlocale** dengan SiteNav, judul, satu kalimat, tiga tautan tujuan, SiteFooter.
- [ ] **Langkah 6:** `/verifikasi`, lalu cek judul tab dan remah roti di `/id` dan `/en` untuk tiap halaman serta `/id/tidak-ada` dan `/en/tidak-ada`. Jalankan e2e lokal `npm run test:e2e` bila ada spesifikasi yang mencari teks remah roti lama.
- [ ] **Langkah 7: Commit dan PR** "fix(navigasi): judul tab per halaman, remah roti bersama, 404 berlocale".

### Tugas D3: Salinan publik tanpa jargon pengembang (#3, #19)

**Berkas:**
- Ubah: `src/lib/data-sources.ts` (kolom `source`, `license`, `date`, `format`, `usedFor` menjadi kunci terjemahan atau pasangan `…Id`/`…En`, mengikuti pola `titleId`/`titleEn` yang ada), halaman `sumber-data`, `messages/*.json` (bagian metodologi, `dataBencana.lead`, peta `statusNote`, login staf, `"Aggregasi"` → `"Agregasi"`, "Tercile / bucket warna" → "Pembagian kelas warna")
- Buat: `docs/pengembangan/sumber-data-teknis.md` (catatan teknis yang dipindahkan: nama tabel Superset, `coord_quality`, skrip impor, env basemap)
- Tes: `src/lib/salinan-publik.test.ts`

- [ ] **Langkah 1: Tes gagal.** Nilai `messages/id.json` dan `messages/en.json` di bawah namespace publik (bukan `admin`) tidak memuat pola `/fixture|bukan hex|Supabase|NEXT_PUBLIC_|\/api\/|python3|dry-run|bbox|pdsi_staging|Aggregasi/`. Teks yang dirender `sumber-data/page.tsx` di locale `id` tidak memakai kolom berbahasa Inggris saja.
- [ ] **Langkah 2:** `npm test` → gagal.
- [ ] **Langkah 3: Tulis ulang salinan** dalam bahasa awam: untuk tiap sumber, satu kalimat "Apa", "Dari siapa", "Diperbarui", "Dipakai untuk". Pindahkan detail teknis ke berkas docs. Tambah daftar isi berjangkar di bagian atas Sumber data.
- [ ] **Langkah 4 (setelah K4):** hapus `href` Google Sheets internal dari entri publik.
- [ ] **Langkah 5:** `/verifikasi`; baca ulang `/id/sumber-data`, `/en/data-sources`, `/id/metodologi`, `/id/peta` (legenda), `/id/admin/login`.
- [ ] **Langkah 6: Commit dan PR** "fix(salinan): sumber data dan metodologi dalam bahasa awam, id dan en".

## Tahap 2: Ponsel dulu

### Tugas D4: Lapor di depan pada header dan menu ponsel (#6)

**Berkas:** Ubah `src/components/SiteNav.tsx` (header ponsel sekitar baris 220–250, menu baris 266–303), `messages/*.json` (`nav.laporShort`). Tes: `src/lib/nav-ponsel-lapor.test.ts`.

- [ ] **Langkah 1: Tes gagal.** Di blok `data-nav-ia="mobile"`, tautan `/lapor/kejadian` dan `/lapor/penanganan` muncul sebelum `peta.href`; `ReportLaporDropdown` dengan `shape="row"` tidak lagi dipakai di menu ponsel; header ponsel memuat `Link` ke `/lapor` dengan `buttonVariants({ variant: "accent"` dan tombol masuk staf pindah ke dalam menu; menu memuat `tel:112` dan `tel:117`.
- [ ] **Langkah 2:** `npm test` → gagal.
- [ ] **Langkah 3: Implementasi** sesuai tes. Header ponsel: logo, tombol "Lapor" oranye, tombol menu. Masuk staf menjadi baris terakhir menu sebelum bahasa dan tema.
- [ ] **Langkah 4:** `/verifikasi`; cek 320px dan 390px, `/id` dan `/en`, fokus papan ketik di menu.
- [ ] **Langkah 5: Commit dan PR** "fix(nav): tombol Lapor di header dan menu ponsel".

### Tugas D5: Tabel Kejadian sebagai kartu di ponsel, format tanggal seragam (#4, #17)

**Berkas:** Buat `src/lib/format-hari-tanggal.ts` + `.test.ts`. Ubah `src/components/kejadian/KejadianTable.tsx` (tabel di baris 477–560). Tes sumber: `src/lib/kejadian-kartu-ponsel.test.ts`.

**Antarmuka:** `formatHariTanggal(raw: string, locale: "id" | "en"): string`.

- [ ] **Langkah 1: Tes gagal util.** `formatHariTanggal("Senin, 2026-12-14", "id")` → `"Senin, 14 Desember 2026"`; `("Senin, 2026-12-14", "en")` → `"Monday, 14 December 2026"`; `"November-Desember 2025"` dan `"Juni 2024"` dikembalikan apa adanya; string kosong → `""`.
- [ ] **Langkah 2: Tes gagal sumber.** `KejadianTable.tsx` memuat daftar `md:hidden` berisi `<article` per baris dan pembungkus tabel ber-`hidden md:block`; kolom waktu memanggil `formatHariTanggal`.
- [ ] **Langkah 3:** `npm test` → gagal.
- [ ] **Langkah 4: Implementasi.** Kartu ponsel: baris 1 jenis bencana + chip status (tidak pecah, `whitespace-nowrap` dengan elipsis bila perlu), baris 2 tanggal, baris 3 lokasi (maks 2 baris), baris 4 meninggal/pengungsi bila ada, tombol Detail selebar kartu. Tabel desktop tidak berubah selain format tanggal.
- [ ] **Langkah 5:** `/verifikasi`; cek `/id/data-bencana` dan `/en/disaster-data` di 390px dan 1440px, buka satu Detail.
- [ ] **Langkah 6: Commit dan PR** "fix(kejadian): daftar kartu di ponsel dan tanggal berformat Indonesia".

### Tugas D8: Maskot tidak menutupi konten; formulir lapor ponsel satu kolom (#13, #14)

**Berkas:** Ubah `src/components/panduan/GuideBot.tsx` (posisi `fixed` di baris 556), komponen formulir lapor kejadian (`src/components/laporan/*` yang merender bingkai lokasi), `messages/*.json` (`Latitude`/`Longitude` → `Lintang`/`Bujur` di id). Tes: `src/lib/maskot-dan-lapor-ponsel.test.ts`.

- [ ] **Langkah 1: Tes gagal.** `GuideBot.tsx` tidak merender (atau hanya ikon tanpa gelembung) saat `pathname` diawali `/lapor` atau `/peta`; gelembung pengantar memakai kunci penyimpanan per sesi; `layout` atau `globals.css` memberi `padding-bottom` halaman sebesar tinggi maskot di bawah `sm`. Formulir lapor tidak menumpuk dua bingkai berborder untuk langkah lokasi; kisi kabupaten/kecamatan `grid-cols-1 sm:grid-cols-2`.
- [ ] **Langkah 2:** `npm test` → gagal.
- [ ] **Langkah 3: Implementasi** sesuai tes. Kunci `localStorage` gelembung yang sudah ada (`TANGGAPI_BUBBLE_STORAGE`) tetap dihormati; jangan mengubah perilaku tur panduan.
- [ ] **Langkah 4:** `/verifikasi`; cek `/id`, `/id/peta`, `/id/lapor/kejadian` di 320px dan 390px. Jangan menekan "Kirim".
- [ ] **Langkah 5: Commit dan PR** "fix(ponsel): maskot tidak menutupi konten, formulir lapor satu kolom".

## Tahap 3: Keadaan kosong dan disiplin visual

### Tugas D6: Destana dan Pelatihan dengan keadaan kosong yang jujur (#5, #7)

**Berkas:** Ubah `src/components/sik/DestanaPublicList.tsx`, `src/components/sik/PelatihanPublic.tsx`, `messages/*.json` (`destanaPublic.belumAdaPenilaian`, `.cariDesa`, `pelatihanPublic.jadwalKosong`, `.wajib`, `.hint.*`, `.submit`). Tes: `src/lib/destana-pelatihan-kosong.test.ts`.

- [ ] **Langkah 1: Tes gagal.** Bila `counts.utama + counts.madya + counts.pratama === 0`, `DestanaPublicList` merender `Empty` dengan `belumAdaPenilaian` dan kotak cari desa, bukan tabel penuh; tabel dipaginasi 50 baris dengan pencarian nama desa. `PelatihanPublic` merender `jadwalKosong` saat jadwal 0; tombol kirim memakai `t("submit")` (bukan teks "Kirim" tertanam); kolom wajib ditandai dan punya `aria-describedby` ke petunjuk.
- [ ] **Langkah 2:** `npm test` → gagal.
- [ ] **Langkah 3: Implementasi.** Hitungan per kabupaten tetap tampil di kartu ringkasan.
- [ ] **Langkah 4:** `/verifikasi`; cek `/id/destana`, `/en/destana`, `/id/pelatihan`, `/en/training`. Jangan mengirim formulir pelatihan.
- [ ] **Langkah 5: Commit dan PR** "fix(siaga): keadaan kosong Destana dan Pelatihan".

### Tugas D7: Oranye hanya untuk aksi dan Siaga; satu tombol utama (#11, #12, #20, #21)

**Berkas:** Ubah `src/components/beranda/format.ts` (`kelasRisikoChip`, `kelasRisikoBar`), `src/components/beranda/RisikoLadder.tsx`, `src/components/weather/WeatherInovasiStrip.tsx` (badge "Eksperimen"), komponen yang memakai tombol utama berbeda (hero `DataHero`, `LaporCta`, kartu di `lapor/page.tsx`, `MasukCta`, tombol "Lanjut"/"Kirim"/"Masuk"), carousel berita (titik), grafik tahun di `DataHero`. Tes: perluas `src/lib/peudeung-v2.test.ts` atau buat `src/lib/disiplin-warna.test.ts`.

- [ ] **Langkah 1: Tes gagal.** `kelasRisikoChip("TINGGI")` tidak memuat `--aksi`; badge `trigger` cuaca tidak memuat `--aksi`; tombol aksi utama di komponen terdaftar memakai `buttonVariants({ variant: "accent"` (aksi warga) atau `variant: "default"` (aksi lain), tanpa kelas warna latar tertanam; titik carousel tidak dirender bila jumlah slide > 7.
- [ ] **Langkah 2:** `npm test` → gagal.
- [ ] **Langkah 3: Implementasi.** Badge risiko: garis `--ink`/`--border` dengan teks tinta, kelas dibedakan lewat teks dan tebal garis. Tombol "Lanjut", "Kirim", "Masuk" memakai varian yang kontrasnya jelas di tema gelap (cek dengan axe di e2e). Label tahun grafik empat digit di ujung dan tiap lima tahun.
- [ ] **Langkah 4:** `/verifikasi` dan `npm run test:e2e` (axe). Tangkapan layar sebelum/sesudah beranda, lapor, pelatihan di tema gelap dan terang.
- [ ] **Langkah 5: Commit dan PR** "fix(visual): oranye untuk aksi saja, satu varian tombol utama".

## Tahap 4: Setelah keputusan pemilik

### Tugas T1: Urutan beranda (K1, temuan #1)

**Berkas:** `src/app/[locale]/page.tsx:29-39`, `src/lib/beranda-produksi.test.ts`, `src/lib/fe-62-beranda.test.ts`.

- [ ] **Langkah 1: Tes gagal** yang mengunci urutan pilihan K1 (indeks `<PeringatanBento />` < indeks `<DataHero />` dan < `<TentangSection />`).
- [ ] **Langkah 2: Implementasi** urutan; H1 halaman mengikuti seksi pertama (bila hero misi di atas, judulnya menjadi H1 dan "Statistik kebencanaan Aceh" turun ke H2). Hash tur panduan (`#hero`, `#status`, …) tetap ada.
- [ ] **Langkah 3:** `/verifikasi`, e2e, cek `/id` dan `/en` desktop dan ponsel. **Commit dan PR** "fix(beranda): peringatan dini di atas".

### Tugas T2: Tema bawaan mengikuti sistem (K2, temuan #16)

**Berkas:** `src/components/providers/ThemeProvider.tsx:21-25`, skrip anti-kedip di `layout.tsx` bila ada. Tes: `src/lib/tema-bawaan.test.ts`.

- [ ] **Langkah 1: Tes gagal:** tanpa nilai `at-theme`, tema awal dibaca dari `matchMedia("(prefers-color-scheme: dark)")`; nilai tersimpan tetap menang.
- [ ] **Langkah 2: Implementasi**, pastikan tidak ada kedip tema saat muat (atribut `data-theme` diset sebelum hidrasi).
- [ ] **Langkah 3:** `/verifikasi`, e2e (proyek e2e memakai tema terang), **commit dan PR** "fix(tema): ikuti preferensi sistem".

## Penutup: audit ulang

- [ ] Setelah D1–D8 (dan T1–T2 bila disetujui) di-merge, jalankan `/frontend-design-audit:evaluate` pada produksi dengan cakupan yang sama, bandingkan dengan 21 temuan awal, dan catat hasilnya di `docs/riwayat/`.

## Urutan dan ketergantungan

| Urutan | PR | Temuan | Bergantung pada | Perkiraan ukuran |
| --- | --- | --- | --- | --- |
| 1 | D1 Nomor penting | #2, #15, #18 | K3 hanya untuk langkah 6 | Kecil |
| 2 | D2 Judul, remah roti, 404 | #8, #9, #10 | — | Sedang (13 halaman, perubahan seragam) |
| 3 | D3 Salinan publik | #3, #19 | K4 untuk langkah 4 | Sedang |
| 4 | D4 Nav ponsel | #6 | — | Kecil |
| 5 | D5 Kejadian di ponsel | #4, #17 | — | Sedang |
| 6 | D8 Maskot dan formulir lapor | #13, #14 | — | Kecil |
| 7 | D6 Destana dan Pelatihan | #5, #7 | — | Kecil |
| 8 | D7 Warna dan tombol | #11, #12, #20, #21 | Sebaiknya setelah D4 dan D8 (menyentuh tombol yang sama) | Sedang |
| 9 | T1 Urutan beranda | #1 | K1 | Kecil |
| 10 | T2 Tema bawaan | #16 | K2 | Kecil |

D1–D6 dan D8 tidak saling menyentuh berkas yang sama kecuali `messages/*.json`; bila dua PR terbuka bersamaan, konflik di berkas pesan diselesaikan dengan menggabungkan `main` ke cabang, bukan rebase.
