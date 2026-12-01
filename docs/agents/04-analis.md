# Brief agent analis

Anda mengunci kriteria, menutup celah uji, dan menulis naskah yang tidak boleh ditebak agen lain. Baca [00-protokol.md](00-protokol.md) lalu kerjakan tiket sesuai [STATUS.md](../riwayat/STATUS.md).

Anda boleh menambah uji dan memperbaiki CI. Anda tidak merancang skema overlay atau mengubah filter Aceh kecuali untuk menuliskan penerimaan.

## Tiket gelombang 1

### AN-1 — uji matriks otorisasi

Jurnal: `jurnal/AN-1.md`

**Niat yang harus tertulis.** Dua celah P0 review (DELETE kejadian lintas kabupaten; GET dampak lintas kabupaten) harus tertangkap jika guard dihapus.

**Berkas.** Uji baru di samping `src/lib/sik/roles.ts`, `src/lib/auth/admin.ts`, `src/lib/security/public-post.ts`. Ekstrak logika murni jika rute sulit diuji.

**Tabel wajib.**

| kasus | peran | wilayah | hasil |
| --- | --- | --- | --- |
| hapus kejadian kab lain | admin_kabkota | kab A, kejadian kab B | tolak |
| hapus kejadian kab sendiri | admin_kabkota | sama | izinkan jika fase mengizinkan |
| hapus fase statis | admin_kabkota | sama | 409 kecuali `canLockStatis` |
| baca dampak kab lain | admin_kabkota | kab A, kejadian kab B | tolak |
| GET laporan PII | admin_desa / penilai_pkd | — | tolak modul moderasi |
| GET laporan PII | admin_provinsi | — | izinkan |

**Kriteria.**

- Uji tabel lulus.
- `npm test` hijau.
- Tidak mengubah perilaku produksi kecuali mengekstrak fungsi murni tanpa mengubah aturan.

### AN-2 — Node CI = `engines`

Jurnal: `jurnal/AN-2.md`

**Berkas.** `.github/workflows/ci.yml`

**Kriteria.** `node-version` menjadi `22`, selaras `package.json` `engines.node`.

### AN-3 — naskah konfirmasi Tatonas

Jurnal: `jurnal/AN-3.md`

Ini tulisan, bukan kode.

**Niat.** Agent data tidak boleh menebak `kd_hardware`. Tulis pertanyaan untuk penyedia: arti kode 1, 2, 3, 4, 5, 8, 9; satuan `cm` versus `mm`; apakah AWLR selalu kode 1.

**Kriteria.**

- Naskah siap dikirim, bahasa Indonesia, tanpa usulan pemetaan spekulatif.
- STATUS menandai DATA-4 sebagai `menunggu-naskah` sampai jawaban penyedia masuk.

## Tiket gelombang 2 — naskah dulu

### AN-4 — naskah sinyal overlay → calon kejadian

Jurnal: `jurnal/AN-4.md`

Tulis sebelum backend mengerjakan BE-6.

Wajib diputuskan secara tertulis:

- Sinyal mana yang boleh menjadi calon: BMKG, MAGMA, Sipongi, Tatonas.
- Apakah otomatis, manual dari popup, atau keduanya.
- Status awal calon (draf, usulan, perlu tinjauan).
- Siapa yang boleh menerima/menolak.
- Apa yang disalin ke `kejadian_operasi` dan apa yang hanya tautan `external_id`.
- Apa yang terjadi jika sinyal hulu hilang.

Backend tidak mulai BE-6 sebelum naskah ini berstatus `siap-kode` setelah bacaan ulang.

### AN-6 — naskah UI calon kejadian

Jurnal: `jurnal/AN-6.md`. Gelombang 4. Tulisan, bukan kode UI.

API sudah ada (BE-6): `GET/POST /api/sik/calon-kejadian`, `…/[id]/terima`, `…/[id]/tolak`. AN-4 tetap kontrak otorisasi dan field. Tiket ini mengunci **permukaan** saja.

Wajib diputuskan secara tertulis, satu perilaku per butir:

- Di halaman mana daftar calon hidup (rute konsol, bukan modul sidebar baru kecuali alasan tertulis).
- Siapa yang melihat tautan (modul `kejadian` yang sama dengan AN-4).
- Kolom daftar dan filter status.
- Form terima/tolak: field mana yang tampil, kapan wajib (kabupaten untuk `admin_kabkota` belum terikat; `waktu_kejadian` jika `waktu_sinyal` kosong; `kode_jenis` jika usulan kosong).
- Ke mana petugas diarahkan setelah terima.
- Apakah tombol popup peta masuk tiket FE-8 atau ditunda. Jika ditunda, tulis “bukan FE-8”.
- Namespace i18n baru (hanya menambah kunci).

Jangan menambah peran, jangan membuat kejadian `aktif`, jangan popup publik menulis calon, jangan menebak Tatonas/KRB/korban. Jika API sudah cukup, jangan membuat tiket backend. Frontend tidak mulai FE-8 sebelum naskah ini `siap-kode`.

### AN-8 — Satu Data Bencana daerah

Jurnal: `jurnal/AN-8.md`

Tulis sebelum DATA-5 / BE-9 / BE-10 / FE-9. Jangan menabrak AN-6 (permukaan calon) atau FE-7 (sisa hazards).

Wajib diputuskan secara tertulis (sudah di jurnal):

- Dual-track Pasal 32/33 di atas calon + `fase_data`, bukan peran posko.
- Katalog 12 kunci, kelas akses, kode referensi.
- Jejak `sdb_validasi` dan kalender `sdb_jadwal_kirim` sebagai tabel baru.
- Checklist kunci statis (delapan butir) tanpa kolom baru di `kejadian_operasi`.
- Lampiran Juklak: P2 tutup celah tidak dibuka ulang.
- Non-tujuan: POST nasional, DIBI id, Destana skor, DATA-4, perluasan `is_ops()`.

Pelaksana tidak merancang skema di luar naskah. Gelombang 5 sudah mengerjakan DATA-5 / BE-9 / BE-10 / FE-9. Jangan menulis ulang naskah kecuali koordinator membuka celah.

### AN-9 — naskah penerimaan produksi G2–G5

Jurnal: `jurnal/AN-9.md`. Gelombang 6. Selesai. Jangan diulang. Tulisan + uji inventaris. Tidak mengubah rumus PKD, overlay, atau `crypto.ts`.

Wajib satu daftar:

- Migrasi yang harus hidup di produksi sebelum UI calon / SDB / kunci statis berguna (`20260913`–`20260917`).
- Secret overlay dan env rotasi PII (nama saja, bukan nilai).
- Rute staf/cron yang wajib tercatat di `security/attack-surface.md` (kontrak untuk BE-11).
- Perilaku 500 jika `sdb_validasi` belum ada (BE-10).
- Non-tujuan: DATA-4, AN-7, POST nasional, P2 Juklak.

Uji: berkas tes yang gagal jika `panduan.s8.body` masih mengklaim `GET /api/hazards` hidup, dan gagal jika attack-surface tidak memuat path SDB / calon / peringatan / cron overlay. Tunggu FE-10 dan BE-11 merapikan teks itu, atau tulis tes dulu dan biarkan merah sampai mereka selesai — jangan merapikan pesan/attack-surface sendiri (itu FE-10 / BE-11).

### AN-10 — uji locale staf

Jurnal: `jurnal/AN-10.md`. Gelombang 7. Selesai. Jangan diulang. Uji sumber saja. Jangan menyunting komponen atau `messages/**` (itu FE-11).

Tes baru gagal jika `KejadianOpsList.tsx`, `KejadianOpsDetail.tsx`, atau `CalonKejadianList.tsx` masih memuat `toLocaleString("id-ID")`. Gagal jika `KejadianOpsList` masih memuat header JSX `"KIB"` (bukan `colKib`). Jangan Destana. Jangan DATA-4.

### AN-11 — rapikan status naskah

Jurnal: `jurnal/AN-11.md`. Gelombang 8. Selesai. Jangan diulang.

### AN-12 — uji string hardcoded detail

Jurnal: `jurnal/AN-12.md`. Gelombang 8. Selesai. Jangan diulang.

## Tiket gelombang kemudian

### AN-7 — Destana dua instrumen

Jurnal: `jurnal/AN-7.md`

Tulisan. Tidak mengubah rumus PKD. Korespondensi 32 indikator → Pasal 8 huruf a–q + SI Pasal 20. Pelaksana: DATA-6 / BE-12 / FE-13 / AN-13 di gelombang 9.

### AN-13 — uji kontrak Destana

Jurnal: `jurnal/AN-13.md`. Gelombang 9. Selesai. Jangan diulang.

### AN-14 — naskah penerimaan G9 + uji Destana publik

Jurnal: `jurnal/AN-14.md`. Gelombang 10. Selesai. Jangan diulang.

Tulisan + uji berkas. Jangan menerapkan SQL. Jangan menyunting halaman (itu FE-14). Jangan menulis prosedur serangan. Jangan DATA-4.

### AN-15 — naskah kunci staging + uji berkas

Jurnal: `jurnal/AN-15.md`. Gelombang 11. Selesai. Jangan diulang.

Tulisan + uji berkas. Jangan menerapkan SQL. Jangan menyunting migrasi (itu DATA-8). Jangan menulis prosedur serangan. Jangan DATA-4.

### AN-16 — naskah revoke RPC definer tulis

Jurnal: `jurnal/AN-16.md`. Gelombang 12. Selesai. Jangan diulang.

Tulisan + uji berkas. Jangan menerapkan SQL. Jangan menyunting migrasi (itu DATA-9). Jangan menulis prosedur serangan. Jangan DATA-4. Jangan merevoke fungsi peran di naskah sebagai tugas tiket ini.

### AN-17 — naskah overlay env + uji halaman publik

Jurnal: `jurnal/AN-17.md`. Gelombang 13. Tulisan + uji berkas. Jangan menerapkan secret. Jangan menyunting `.env.example` (itu BE-13) atau halaman (itu FE-15). Jangan menulis nilai secret. Jangan DATA-4. Jangan POST ke cron.

### AN-18 — naskah penerimaan loop overlay

Jurnal: `jurnal/AN-18.md`. Gelombang 14. Tulisan + uji berkas. Jangan menyunting rute (itu BE-14). Jangan menulis nilai secret. Jangan DATA-4. Jangan POST nasional. Jangan membuka P2 Juklak. Naskah: daftar berkas G14; setelah deploy satu `workflow_dispatch` (bukan skip / 404 / 503 not configured); GET kunci live 200 atau 503 upstream. Non-tujuan: tiles, MapOverlays, FAQ, dump RPC.

### AN-19 — naskah rute overlay + GET maritim baca saja

Jurnal: `jurnal/AN-19.md`. Gelombang 15. Tabel path vektor; kontrak GET maritim baca saja. Uji path helper + cron memuat `maritime` tanpa nilai secret. Jangan menyunting rute (itu BE-16) atau hook (itu FE-17) kecuali helper path. Jangan DATA-4.

### AN-20 — naskah fail-closed kab + matriks resource

Jurnal: `jurnal/AN-20.md`. Gelombang 16. Jangan dikode sebelum G15 ditutup. Jangan merevoke `is_staff` / `is_ops`.

### AN-21 — uji matriks kab + resource

Jurnal: `jurnal/AN-21.md`. Gelombang 16. Setelah BE-17. Tutup STATUS G16.

### AN-22 — naskah moderasi scoped + undangan 23 kab

Jurnal: `jurnal/AN-22.md`. Gelombang 17. Jangan dikode rute sebelum naskah. Jangan merevoke `is_staff` / `is_ops`. Jangan mengarang email.

### AN-23 — uji matriks moderasi + staf

Jurnal: `jurnal/AN-23.md`. Gelombang 18. Setelah BE-18/BE-19/FE-18. Tutup STATUS G17/G18. Jangan menandai 23 akun hidup tanpa undangan operator.

### AN-24 — naskah resmi vs inovasi cuaca

Jurnal: `jurnal/AN-24.md`. Gelombang 19. Tulisan, bukan kode UI/API. Kontrak pemisahan BMKG vs WeatherNext 3. Jangan DATA-4. Jangan membuka P2 Juklak.

### AN-25 — uji regresi jalur resmi + inovasi

Jurnal: `jurnal/AN-25.md`. Gelombang 19. Setelah DATA-13 / BE-20 / FE-19. `/api/weather` dan `scoreKab` tidak membaca WN3. Tutup STATUS G19. DATA-4 tetap tertahan.

### AN-29 — naskah halaman Analisis data

Jurnal: `jurnal/AN-29.md`. Gelombang 20. Tulisan, bukan kode UI/API. Kunci rute, URL, API, DIBI terpisah, teaser, i18n. Jangan memakai AN-26. Jangan DATA-4.

### AN-30 — uji penerimaan Analisis data

Jurnal: `jurnal/AN-30.md`. Gelombang 20. Setelah BE-28 / FE-25. Agregat, kosong vs 503, i18n, Tanggapi. Tutup STATUS G20. DATA-4 tetap tertahan. Jangan menandai ECC-S selesai.

### AN-31 — naskah bahaya InaRISK jadi poligon kelas

Jurnal: `jurnal/AN-31.md`. Gelombang 21. Tulisan, bukan kode UI/API. Kontrak ImageServer `exportImage` amplop `ACEH_BBOX` → poligon sedang/tinggi. ID data = DATA-20 (DATA-14 sudah registri kab ECC-S2). Jangan menimpa AN-19 / DATA-11 / FE-17. Jangan DATA-4.

### AN-32 — naskah IRBI/KRB pada Analisis data

Jurnal: `jurnal/AN-32.md`. Gelombang 23. Tulisan, bukan kode UI. Dua variabel kab × ancaman; analogi historis; isolasi KPI. Jangan memakai AN-31. Jangan DATA-4.

### AN-33 — uji penerimaan IRBI/KRB analisis

Jurnal: `jurnal/AN-33.md`. Gelombang 23. Setelah FE-30. Pidie Jaya × gempabumi = TINGGI 26,4; copy bukan prediksi; KPI tidak memuat skor IRBI. Tutup STATUS G23. DATA-4 tetap tertahan.

### AN-34 — naskah Histori Kejadian + Proyeksi Dampak

Jurnal: `jurnal/AN-34.md`. Gelombang 24. Tulisan. Proyeksi empiris dari katalog; IRBI hanya pemilih skenario. Jangan PAGER. Jangan DATA-4.

### AN-35 — uji penerimaan Proyeksi Dampak

Jurnal: `jurnal/AN-35.md`. Gelombang 24. Setelah FE-31. Label, parser magnitudo/air, Pidie Jaya × banjir jiwa historis, gempa pita M tanpa rumah karangan.

### AN-36 — naskah kartu PD maritim

Jurnal: `jurnal/AN-36.md`. Ditunda dari briefing Tanggapi. Kartu ke-5 buletin BMKG. Jangan dikode dari AN-37 / FE-38.

### AN-37 — naskah briefing peringatan Tanggapi

Jurnal: `jurnal/AN-37.md`. Empat umpan on-site. Bukan Web Push / WA. Jangan AN-36. Jangan DATA-4.

### AN-47 — naskah urutan keparahan vs katalog

Jurnal: `jurnal/AN-47.md`. Tulisan + uji berkas. Bento beranda = keparahan; briefing Tanggapi / karusel = katalog. Jangan meratakan ke satu sort. Jangan menimpa AN-36 / AN-37. Jangan DATA-4.

### AN-38 — naskah Daily Brief staf

Jurnal: `jurnal/AN-38.md`. Gelombang 31. Tulisan, bukan kode. Kontrak saluran staf, compose, secret, PII. Jangan AN-36 / AN-37. Jangan DATA-4.

### AN-44 — naskah berkas percakapan Tanggapi

Jurnal: `jurnal/AN-44.md`. Thread lokal + kartu briefing. Bukan CRM staf. Jangan menimpa AN-38 G31. Jangan AN-36 / DATA-4.

### AN-45 — naskah konsep penanganan error

Jurnal: `jurnal/AN-45.md`. Tulisan. Taksonomi kosong sah / stale / hulu gagal / tolak / salah input. Jangan menimpa AN-5 / AN-28. Jangan paket baru. Jangan DATA-4.

### AN-49 — naskah unggah foto sampul CMS

Jurnal: `jurnal/AN-49.md`. Gelombang 36. Tulisan. Bucket `cms-media`; super admin; JPEG/PNG/WebP 5 MiB. Jangan menimpa unggah laporan. Jangan AN-45. Jangan DATA-4.

### AN-50 — uji penerimaan unggah CMS

Jurnal: `jurnal/AN-50.md`. Gelombang 36. Setelah DATA-28 / BE-36 / FE-51. Auth/MIME/regresi laporan; tutup STATUS G36. Jangan PoC. Jangan DATA-4.

### AN-39 — uji penerimaan Daily Brief

Jurnal: `jurnal/AN-39.md`. Gelombang 31. Setelah DATA-24 / BE-29 / FE-39. Kab 403; cron 401/503; compose tidak mengarang; i18n; tutup STATUS G31.

### AN-41 — naskah User Management katalog

Jurnal: `jurnal/AN-41.md`. Gelombang 33. Tulisan. Katalog peran tetap; PATCH/DELETE/tangguh; overlay modul. Jangan menimpa AN-38. Jangan DATA-4.

### AN-42 — uji penerimaan User Management

Jurnal: `jurnal/AN-42.md`. Gelombang 33. Setelah DATA-26 / BE-31 / FE-41. 403 non-super; 409 self / last_super_admin; fallback matriks; helper SQL utuh; tutup STATUS G33.

### AN-53 — naskah verifikasi email staf

Jurnal: `jurnal/AN-53.md`. Tulisan. Undang → `token_hash` → set sandi. Jangan OTP publik. Jangan menimpa AN-44 Tanggapi / AN-45 konsep / FE-50 pager.

### AN-54 — uji penerimaan verifikasi email staf

Jurnal: `jurnal/AN-54.md`. Setelah BE-38 / FE-53. Helper + rute + i18n; bukan E2E kotak masuk. Jangan DATA-4.

### AN-57 — naskah GIBS NRT + FIRMS

Jurnal: `jurnal/AN-57.md`. Gelombang 37. Tulisan. Allowlist GIBS WMTS + FIRMS Area API. Bukan calon/PD/brief. `?nasa=` terpisah. Jangan DATA-4. Jangan C1. Jangan menulis nilai `FIRMS_MAP_KEY`.

### AN-58 — uji isolasi G37

Jurnal: `jurnal/AN-58.md`. Gelombang 37. Setelah BE-40 / FE-60. Isolasi overlay-live/calon/PD/brief; parser URL; HTTP FIRMS; i18n pil. Jangan PoC. Jangan DATA-4.

### AN-45 — naskah konsep Authentication

Jurnal: `jurnal/AN-45.md`. Tulisan. Peta tiga bidang identitas + empat lapisan otorisasi. Jangan dikode dari naskah ini. Jangan OTP. Jangan RBAC dinamis. Jangan DATA-4.

### AN-45 — naskah konsep Rate Limiting

Jurnal: `jurnal/AN-45.md`. Tulisan. Kunci `guardPublicPost` + Upstash yang sudah hidup. Jangan paket baru. Jangan menaikkan kuota. Jangan limiter pada GET inovasi/overlay. Jangan DATA-4.

## Tiket gelombang ECC-S — kerapian

Kontrak: [06-skema-kerapian.md](../riwayat/06-skema-kerapian.md). Jangan DATA-4. Jangan membuka P2 Juklak.

### AN-26 — uji lubang i18n + rute S1

Jurnal: `jurnal/AN-26.md`. Setelah FE-20/FE-21. Kunci ada; path terdaftar; `npm test` hijau.

### AN-27 — naskah registri kab + ruang Aceh (S2)

Jurnal: `jurnal/AN-27.md`. Tulisan dulu. Jangan mengubah `matchesKabScope` di naskah menjadi tebakan.

### AN-28 — naskah 200 kosong vs 503 (S3)

Jurnal: `jurnal/AN-28.md`. Static, maritime, weather, inovasi. Jangan merge jalur cuaca.

## Tiket gelombang ECC-CACHE — konsep caching

Kontrak: [07-konsep-caching.md](../pengembangan/07-konsep-caching.md). AN-ECC-6 mengunci L0–L3.

### AN-51 — naskah GET PD baca L1 (C1)

Jurnal: `jurnal/AN-51.md`. Kontrak. MAGMA/Sipongi/Tatonas GET tanpa scrape. Jangan AN-47. Jangan G36. Jangan DATA-4.

### AN-52 — uji GET PD tanpa scrape

Jurnal: `jurnal/AN-52.md`. Isolasi GET + cabang L1 kosong vs cache stale. Jangan PoC. Jangan DATA-4.

## Saat menutup tiket

Perbarui [STATUS.md](../riwayat/STATUS.md). Baca ulang naskah AN-3, AN-4, AN-6, dan AN-8 keesokan putaran sebelum menandai `siap-kode` ulang. Jangan commit kecuali diminta. Jangan membuka P2 `tutup_celah_juklak`.
