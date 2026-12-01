# Protokol pengembangan Aceh Tangguh

Sumber: review sistem 4 September 2026. Perbaikan P0/P1 yang sudah masuk kode tidak dikerjakan ulang.

Pengembangan dijalankan oleh empat agent wilayah plus harness ECC (koordinator). Setiap agent wilayah hanya mengerjakan klusternya. Output dianggap selesai hanya jika tulisan kerja dan bukti sudah dibaca ulang sampai kriteria penerimaan terpenuhi.

## Agent

| Agent | Brief | Wilayah berkas |
| --- | --- | --- |
| data | [01-data.md](01-data.md) | `scripts/**`, `public/fixtures/**`, migrasi SQL baru di `supabase/migrations/` |
| backend | [02-backend.md](02-backend.md) | `src/app/api/**`, `src/lib/overlay-live.ts`, `src/lib/laporan/**`, `src/lib/security/**`, `src/lib/maritime.ts` |
| frontend | [03-frontend.md](03-frontend.md) | `src/components/**`, `src/hooks/**`, `messages/**`, `src/app/[locale]/**` |
| analis | [04-analis.md](04-analis.md) | uji otorisasi, `.github/workflows/ci.yml`, naskah penerimaan, [STATUS.md](../riwayat/STATUS.md) |
| ecc | [05-ecc.md](05-ecc.md) | harness/koordinator: STATUS, jurnal `KOORD-*` / `AN-ECC-*` / `KOORD-ECC-*`, skill `aceh-ecc` |

Jangan mengedit berkas di luar wilayah kecuali brief menuliskan pengecualian. Migrasi lama tidak diubah; selalu berkas baru.

## Siklus tulis–baca ulang

Satu tiket = satu jurnal di `docs/riwayat/jurnal/<id>.md`.

1. **Tulis niat.** Isi bagian Niat sebelum mengubah kode: tujuan, berkas, langkah, cara membuktikan, risiko.
2. **Baca ulang niat.** Baca niat dari awal sebagai orang yang tidak menulisnya. Perbaiki yang kabur, bertentangan, atau menebak data resmi. Jangan mulai kode sebelum niat bisa dijalankan tanpa tebakan.
3. **Kerjakan.** Ubah hanya berkas yang disebut di niat.
4. **Tulis bukti.** Catat perintah, hasil, dan keputusan. Jika UI berubah, sebut rute yang dicoba dan apa yang terlihat.
5. **Baca ulang bukti versus kriteria.** Setiap butir penerimaan harus tertutup oleh bukti. Jika satu butir belum tertutup, kembali ke langkah 3. Jangan menambah lingkup.
6. **Tutup.** Ubah status jurnal menjadi `selesai`, lalu perbarui [STATUS.md](../riwayat/STATUS.md).

Batas ulang untuk satu tiket: lima putaran. Jika masih gagal, tulis blocker di jurnal dan berhenti.

## Yang tidak boleh

- Menebak kode perangkat Tatonas, zona KRB, atau angka korban.
- Mengubah migrasi yang sudah diterapkan.
- Melaporkan FeatureCollection kosong sebagai keberhasilan jika sumber gagal.
- Memakai bbox sebagai pengganti batas administratif Aceh.
- Commit atau push kecuali diminta koordinator.

## Urutan gelombang

- **Gelombang 0** — selesai pada review. Jangan diulang.
- **Gelombang 1** — empat agent paralel, wilayah berkas tidak bertabrakan.
- **Gelombang 2** — cron overlay dan tautan sinyal→kejadian, setelah skema dan naskah analis ada.
- **Gelombang 3** — selesai kecuali DATA-4 (menunggu jawaban AN-3). Jangan mengulang tiket yang sudah diverifikasi.
- **Gelombang 4** — selesai (sisa hazards + UI staf calon). Jangan mengulang.
- **Gelombang 5** — selesai (SDI daerah AN-8). Jangan mengulang.
- **Gelombang 6** — selesai (sisa review + inventaris). Jangan mengulang.
- **Gelombang 7** — selesai (KIB + tanggal locale staf). Jangan mengulang.
- **Gelombang 8** — selesai (rapikan proses + i18n detail). Jangan mengulang.
- **Gelombang 9** — selesai (Destana AN-7). Jangan mengulang. DATA-4 tetap tertahan. Jangan POST nasional. Jangan membuka P2 Juklak.
- **Gelombang 10** — selesai (migrasi produksi + i18n Destana publik). Jangan mengulang. DATA-4 tetap tertahan. Jangan POST nasional. Jangan membuka P2 Juklak. Jangan menyunting SQL migrasi yang sudah diterapkan.
- **Gelombang 11** — selesai (kunci staging `_tmp_profil_sheet_apply`). Jangan mengulang. DATA-4 tetap tertahan. Jangan POST nasional. Jangan membuka P2 Juklak. Jangan menyunting SQL migrasi yang sudah diterapkan.
- **Gelombang 12** — selesai (revoke RPC definer tulis). Jangan mengulang. DATA-4 tetap tertahan. Jangan POST nasional. Jangan membuka P2 Juklak. Jangan menyunting SQL migrasi yang sudah diterapkan.
- **Gelombang 13** — nama env overlay + i18n tiga halaman publik. Jangan mengulang. DATA-4 tetap tertahan. Jangan POST nasional. Jangan membuka P2 Juklak. Jangan menulis nilai `OVERLAY_CRON_SECRET`. Jangan POST ke cron overlay.
- **Gelombang 14** — selesai (loop overlay di pohon git produksi). Jangan mengulang. DATA-4 tetap tertahan. Jangan POST nasional. Jangan membuka P2 Juklak. Jangan menulis nilai `OVERLAY_CRON_SECRET`. Jangan menyelaraskan seluruh tumpukan lokal.
- **Gelombang 15** — cron maritim + hook rute overlay + dump RPC marker. Jangan DATA-4. Jangan membuka P2 Juklak. Jangan POST nasional. Jangan menulis nilai `OVERLAY_CRON_SECRET`. Jangan mengubah `matchesKabScope` (itu G16 / AN-20).
- **Gelombang 16** — fail-closed kab + filter `/sik/resource`. Jangan dikode sebelum AN-20 selesai. Jangan DATA-4. Jangan merevoke `is_staff` / `is_ops`.
- **Gelombang 17** — naskah AN-22 + saring moderasi laporan per kab. Jangan undang 23 akun sebelum BE-18. Jangan DATA-4. Jangan merevoke `is_staff` / `is_ops`.
- **Gelombang 18** — API/UI undangan `admin_kabkota` + unik parsial. Email tidak dikarang. Jangan DATA-4. Jangan merevoke `is_staff` / `is_ops`.
- **Gelombang 19** — lapisan inovasi WeatherNext 3 terpisah dari mesin resmi BMKG. Jangan merge ke `/api/weather`. Jangan DATA-4. Jangan membuka P2 Juklak. Jangan POST nasional.
- **Gelombang 20** — halaman Analisis data bencana. Jangan meniru tabel Data bencana atau artikel Publikasi. Jangan menjumlahkan DIBI. Jangan memakai ID AN-26/27, FE-20, atau BE-21. Jangan DATA-4. Jangan membuka P2 Juklak. Jangan POST nasional.
- **Gelombang ECC-C** — wrapper skill/agent harness. Jangan menjalankan installer ke `.cursor/` aplikasi. Jangan DATA-4.
- **Gelombang ECC-A** — install selektif setelah AN-ECC-2 selesai. Profil `minimal`, tanpa hooks. Jangan dump katalog. Jangan DATA-4.
- **Gelombang ECC-S** — skema kerapian (AN-ECC-5). Kode S1 hanya setelah skema `selesai`. Jangan DATA-4. Jangan membuka P2 Juklak. Jangan POST nasional.
- **Gelombang 21** — Bahaya InaRISK jadi poligon kelas sedang/tinggi di `ACEH_BBOX`. Jangan POST nasional. Jangan mengubah clip patahan. Jangan hapus proxy ubin. DATA-4 tetap tertahan. ID data = DATA-20 (DATA-14 sudah registri kab).
- **Gelombang 22** — chrome navbar, dialog WeatherNext, LOD R3P kab, kartu titik peta, tilikan staf. Jangan DATA-4. Jangan POST nasional. Jangan membuka P2 Juklak. Jangan ingest pengungsian.
- **Gelombang 23** — selesai (IRBI 2025 + KRB pada Analisis data). Jangan mengulang. Jangan menjumlahkan skor ke KPI. Jangan mengarang zona KRB I/II/III. Jangan DATA-4. Jangan POST nasional. Jangan membuka P2 Juklak. ID naskah = AN-32 (AN-31 sudah G21). UI = FE-30 (FE-27 di main sudah cuaca).
- **Gelombang 24** — selesai (Histori Kejadian + Proyeksi Dampak empiris). Jangan mengulang. Jangan model PAGER/OpenQuake. Jangan angka meninggal dari skor IRBI. Jangan DATA-4. Jangan POST nasional. Jangan membuka P2 Juklak. UI = FE-31 (FE-28 di main sudah navbar).
- **Gelombang 25** — polish UI Analisis ancaman pasca #70. Jangan mengubah logika IRBI/KRB atau rumus proyeksi. Jangan DATA-4. Jangan POST nasional. Jangan membuka P2 Juklak. UI = FE-32.
- **Gelombang 26** — peta operasional SoT #2 (kartu + overlay stale/503). Jangan mengubah ukuran marker/ikon. Jangan retile / PMTiles. Jangan AreaProfil / Distribusi / SIK / basemap. Jangan DATA-4. Jangan POST nasional. Jangan membuka P2 Juklak. UI = FE-33.
- **Gelombang 27** — staf kab SoT #3 (empty state + undangan pending). Jangan memperluas akses kab. Jangan endpoint baru. Jangan lime. Oranye hanya CTA. Jangan DATA-4. Jangan POST nasional. Jangan membuka P2 Juklak. UI = FE-34.
- **Gelombang 28** — PD/cuaca SoT #4 (type floor + kontras kartu, CTA WeatherNext). Jangan mengubah tinggi/gulir kartu. Jangan DATA-4 / loggerKind. Jangan section cuaca kedua. Jangan mengarang titik WN3/MAGMA. Jangan POST nasional. Jangan membuka P2 Juklak. UI = FE-35.
- **Gelombang 29** — Destana SoT #1 (type floor + Empty/Skeleton). Jangan mengubah API/RLS/skema Destana. Jangan AreaProfil IA #50. Jangan MAGMA / cuaca / SIK apply / r3p-kab. Jangan POST nasional. Jangan membuka P2 Juklak. UI = FE-36.
- **Gelombang 30** — Tanggapi CTA pada Distribusi/AreaProfil desa + kartu titik berkode 10 digit. Jangan mengubah IA #50. Jangan retile / basemap / SIK / rumus Analisis. Jangan mengarang angka korban di seed. UI = FE-37.
- **Gelombang 31** — Daily Brief staf (compose + WA + `/brief/[ymd]`). Jangan OTP publik. Jangan AN-36 / FE-38 / DATA-4. Jangan POST nasional. Jangan membuka P2 Juklak. Jangan menulis nilai `DAILY_BRIEF_CRON_SECRET`. G32 riset AI jangan dikode.
- **Gelombang 32** — riset AI Daily Brief. Jangan dikode sebelum naskah G32. Jangan OTP publik. Jangan DATA-4.
- **Gelombang 33** — User Management katalog (AN-41). Jangan memakai ID G31 (AN-38 / DATA-24 / BE-29 / FE-39). Jangan merevoke `is_staff` / `is_ops` / `is_walidata`. Jangan DATA-4. Jangan POST nasional. Jangan membuka P2 Juklak. Jangan RBAC dinamis.
- **Gelombang 34** — kartu PD maritim dari buletin BMKG (AN-36). Jangan menulis `overlay_live_features`. Jangan membuka calon. Jangan merge `/api/weather`. Jangan InaWaves. Jangan DATA-4. Jangan POST nasional. Jangan membuka P2 Juklak. ID = DATA-27 / BE-32 / FE-42. Jangan memakai ID G32.
- **Gelombang ECC-CACHE** — naskah empat lapisan cache (AN-ECC-6). C1 = AN-51 / BE-37 / AN-52. Jangan dikode BE-37 sebelum AN-51. Jangan memakai AN-47 untuk C1. Jangan Upstash sebagai store overlay. Jangan DATA-4. Jangan merge `/api/weather`. Jangan menimpa G36 CMS.
- **Gelombang 36** — unggah foto sampul CMS staf (`cms-media`). Jangan menimpa unggah laporan. Jangan PDF/SVG/TUS. Jangan DATA-4. Jangan POST nasional. Jangan membuka P2 Juklak. ID = AN-49 / DATA-28 / BE-36 / FE-51 / AN-50. Jangan memakai ID G32. Jangan AN-45 / FE-50 / C1.
- **Gelombang 37** — konteks satelit NASA GIBS/FIRMS NRT (visual saja). Jangan overlay live / calon / PD / Daily Brief. Jangan proxy ubin GIBS. Jangan `OverlayLayerKey` baru. Jangan menulis nilai `FIRMS_MAP_KEY`. Jangan DATA-4. Jangan merge `/api/weather`. Jangan C1 / BE-37. ID = AN-57 / BE-40 / FE-60 / AN-58. FE-57 = Tanggapi analisis (#106), bukan peta G37. URL peta tetap `history.replaceState` (#103).
