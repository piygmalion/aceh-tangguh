# Perbaikan Temuan P2 (API SIK) Implementation Plan

> **For agentic workers:** Implement only after Pak Pygmalion reviews this plan. Steps use checkbox (`- [ ]`) syntax for tracking. Do not merge, deploy, or push to `main`. If this plan conflicts with `AGENTS.md`, `AGENTS.md` wins. Do not invoke subagent-driven-development, executing-plans, or finishing-a-development-branch.

**Goal:** Menutup temuan bug hunt partisi P2 yang lolos uji silang 30 November 2026 (`qa-bug-hunt/verify/P1-P3.md`) (`src/app/api/sik/**`): kebocoran scope kab pada tulisan, transisi status ilegal, race terima/verifikasi, dan zona waktu/validasi.

**Architecture:** Keputusan otorisasi dipindah ke helper murni di `src/lib/sik/` (pola yang sudah ada: `authorizeKejadianDelete`, `authorizeResourceRow`). Rute hanya memuat baris, memanggil helper, lalu menulis. Helper diuji `node:test` di `src/lib/sik/*.test.ts` sehingga masuk `npm test` dan CI. Tidak ada migrasi SQL baru. Race diselesaikan dengan UPDATE bersyarat (klaim dulu) dan kompensasi, bukan lock DB.

**Tech Stack:** Next.js 14 App Router, TypeScript, Zod, supabase-js, `node:test` + `tsx`.

**Spec:** Laporan temuan `qa-bug-hunt/findings/P2.md` (gitignored, ringkasan di tabel bawah); kontrak peran di `src/lib/sik/roles.ts`; Juklak fase data di `src/lib/sik/juklak.ts`; SRS `docs/pengembangan/SRS.md` KF-KEJ-1/2/7/8, KF-AUT-3, KF-DES-2.

| Temuan | Severity | Inti | Task |
| --- | --- | --- | --- |
| P2-01 | High | Verifikasi laporan kab lain → 201 | 2 |
| P2-02 | Medium | POST kejadian dengan `kode_kabupaten` asing diterima | 1 |
| P2-03 | Medium | PATCH memindah kejadian ke kab lain; KIB tidak dialokasi ulang | 1 |
| P2-04 | Medium | `laporan_id` di POST kejadian meng-approve laporan kab lain | 2 |
| P2-05 | Low | Terima calon bersamaan → 2 kejadian; pola sama di verifikasi | 3 |
| P2-06 | Medium | PKD: desa lain bisa `submit` tugas `final` (juga lewat tombol UI desa sendiri) | 4 |
| P2-07 | Low | PKD: peran legacy `admin` ditolak kunci/evaluasi/final | 4 |
| P2-08 | Meragukan | `/api/sik/resource` mengubah turunan kejadian `statis`; kontrak kunci statis DB hanya mencakup kejadian, dampak, lokasi | 5 (opsional) |
| P2-09 | Medium | `map-kejadian` memakai `toISOString()` (UTC) | 6 |
| P2-10 | Low | Filter tahun publik pakai zona server; tahun non-angka diam-diam diabaikan | 6 |
| P2-11 | Low | `waktu_kejadian` tak terparse → 500 | 6 |
| P2-12 | Low | `isSikResourceKey("toString")` → true | 5 |

## Global Constraints

- Tidak ada berkas baru di `supabase/migrations/`; migrasi lama tidak disunting.
- Nama rute, nama env, skema, dan `vercel.json` tidak berubah.
- Peran: `admin` dinormalkan ke `admin_provinsi` lewat `normalizedRole` / `isProvinsiOps`; jangan membandingkan `profile.role` mentah.
- `admin_kabkota` tanpa profil kab tetap fail-closed (403).
- Status kab ditentukan katalog `findKabupaten` (kode 4 digit Kemendagri, mis. `1101`), bukan string mentah dari klien.
- Kunci statis: hanya `canLockStatis(profile)` boleh mengubah data kejadian `fase_data === "statis"`; selain itu 409 dengan pesan yang sudah dipakai `"Data statis terkunci"`.
- Respons error tetap bentuk `{ error: string }` dengan status 400/403/404/409/500 seperti rute lain.
- Tanggal/jam tampilan memakai zona `Asia/Jakarta` (pola `tarikhFromWaktu` di `juklak.ts:204`).
- Verifikasi: `npm run lint`, `npm run typecheck`, `npm test`; `npm run build` di akhir karena rute berubah.

## Review Focus

1. **Super admin / provinsi tidak boleh ikut terkunci.** Semua gerbang kab baru harus `ok` untuk non-kab. Test: setiap helper baru punya kasus `admin_provinsi` dan `super_admin` = ok.
2. **Kab menulis nama kab, bukan kode** (`kabupaten: "Aceh Besar"`). Harus diperlakukan sama dengan kodenya. Test di Task 1: input nama kab milik sendiri = ok, nama kab lain = 403.
3. **PATCH tanpa field kab** (hanya ubah nama kejadian) oleh kab tidak boleh 403 dan tidak boleh mengalokasi ulang KIB. Test di Task 1.
4. **Klaim terima gagal di tengah** (insert kejadian error setelah calon diklaim): klaim harus dilepas (`decided_at` kembali null) dan calon tetap `draf`; klaim yang lebih tua dari 120 detik boleh diambil alih. Test di Task 3.
5. **Laporan tanpa kab katalog** (`kabupaten_kota` tak dikenal) diverifikasi oleh kab = 403, oleh provinsi = ok. Test di Task 2.

---

### Task 1: Gerbang kab untuk tulis header kejadian (P2-02, P2-03)

**Files:**
- Create: `src/lib/sik/kejadian-scope.ts`
- Create: `src/lib/sik/kejadian-scope.test.ts`
- Modify: `src/app/api/sik/kejadian/route.ts:64-71` (POST)
- Modify: `src/app/api/sik/kejadian/[id]/route.ts:59-81` (PATCH; cek scope :67, update :74-79)

**Interfaces:**
- Produces:
  - `type KabRef = { kode_kabupaten?: string | null; kabupaten?: string | null }`
  - `type KejadianKabDecision = { ok: true; kab: { kode: string; nama: string } | null } | { ok: false; status: 403; error: "forbidden" }`
  - `resolveKejadianKabWrite(profile: AdminProfile | null, input: KabRef): KejadianKabDecision`
  - `kibPerluAlokasiUlang(current: { kode_kabupaten?: string | null; kode_jenis?: number | string | null; tarikh?: string | null }, next: { kode_kabupaten?: string | null; kode_jenis?: number | string | null; tarikh?: string | null }): boolean`

Aturan `resolveKejadianKabWrite`: input kosong → kab scope sendiri (kab) atau `null` (non-kab); input dikenal katalog → kab itu, tetapi kab-scoped hanya bila kodenya sama dengan kode katalog scope; input tak dikenal katalog → kab-scoped 403, non-kab `kab: null` (perilaku lama).

- [ ] **Step 1: Tulis tes gagal** di `kejadian-scope.test.ts`: profil kab `kodeKabupaten: "1101"`:
  - `resolveKejadianKabWrite(kab1101, {})` → `{ ok: true, kab: { kode: "1101", ... } }`
  - `{ kode_kabupaten: "1103" }` → `{ ok: false, status: 403 }`
  - `{ kabupaten: <nama katalog 1101> }` → ok dengan kode `1101`; nama katalog 1103 → 403
  - `{ kode_kabupaten: "9999" }` → 403
  - profil kab tanpa kode/nama → 403
  - `admin_provinsi`, `super_admin`, dan legacy `admin` dengan `{ kode_kabupaten: "1103" }` → ok kode `1103`
  - `kibPerluAlokasiUlang({kode_kabupaten:"1101",kode_jenis:107,tarikh:"2026-03-10"}, {kode_kabupaten:"1101"})` → false; ubah kab, jenis, atau tarikh → true
- [ ] **Step 2: Jalankan, pastikan gagal.** `TSX_TSCONFIG_PATH=./tsconfig.test.json node --import tsx --test src/lib/sik/kejadian-scope.test.ts` → FAIL (modul tidak ada).
- [ ] **Step 3: Implementasi helper** di `kejadian-scope.ts` memakai `isKabScoped`, `scopeKabupaten` (`roles.ts`) dan `findKabupaten` (`juklak.ts`).
- [ ] **Step 4: Pasang di POST.** Ganti blok `if (kabScope && !header.kode_kabupaten) ...` + `findKabupaten` dengan `resolveKejadianKabWrite`; 403 bila `!ok`; isi `header.kode_kabupaten`/`header.kabupaten` dari `decision.kab` bila ada.
- [ ] **Step 5: Pasang di PATCH.** Setelah cek `matchesKabScope(current)` dan statis: bila `"kode_kabupaten" in header || "kabupaten" in header`, panggil `resolveKejadianKabWrite`; 403 bila `!ok`; normalisasi header. Hitung `tarikh` baru (`resolveTarikh`) bila `waktu_kejadian`/`tarikh` berubah. Bila `kibPerluAlokasiUlang(current, gabungan)`, panggil `allocateKib` (pola POST, `kejadian/route.ts:74-90`) dengan `excludeId: params.id` (parameter yang sudah ada di `kejadian-write.ts:23`) supaya nomor milik kejadian ini sendiri tidak dihitung, lalu sertakan `kib`, `kib_index`, `tarikh` di update.
- [ ] **Step 6: Jalankan tes** → PASS; `npm run typecheck` → 0 error.
- [ ] **Step 7: Commit** `fix(sik): tolak tulis kejadian lintas kab dan alokasi ulang KIB`.

### Task 2: Gerbang kab untuk laporan pada verifikasi dan POST kejadian (P2-01, P2-04)

**Files:**
- Modify: `src/lib/sik/laporan-scope.ts` (tambah fungsi)
- Modify: `src/lib/sik/laporan-scope.test.ts`
- Modify: `src/app/api/sik/verifikasi/route.ts:35-45`
- Modify: `src/app/api/sik/kejadian/route.ts:127-136`

**Interfaces:**
- Consumes: `matchesLaporanKabScope(profile, kabupatenKota)` (sudah ada).
- Produces: `authorizeLaporanModerasi(profile: AdminProfile | null, laporan: { kabupaten_kota: string | null; kejadian_id?: string | null }): ScopeDecision` → 403 bila scope kab tidak cocok; 409 `"laporan sudah tertaut"` bila `kejadian_id` terisi.

- [ ] **Step 1: Tes gagal**: kab 1101 + laporan `kabupaten_kota` nama katalog 1103 → 403; laporan kab sendiri → ok; `kabupaten_kota: "Antah Berantah"` → kab 403, provinsi ok; laporan dengan `kejadian_id` → 409.
- [ ] **Step 2: Jalankan** `node --import tsx --test src/lib/sik/laporan-scope.test.ts` → FAIL.
- [ ] **Step 3: Implementasi** `authorizeLaporanModerasi`.
- [ ] **Step 4: Verifikasi route**: setelah laporan dimuat dan sebelum `allocateKib`, panggil helper untuk cek scope (403). Kasus `kejadian_id` terisi tetap mengembalikan `{ kejadian_id, existing: true }` seperti sekarang (bukan 409).
- [ ] **Step 5: POST kejadian**: bila `header.laporan_id`, muat `laporan_kejadian` (`kabupaten_kota, kejadian_id`) **sebelum** insert kejadian; 404 bila tidak ada; tolak dengan keputusan helper. Setelah insert, update laporan dengan `.is("kejadian_id", null)` dan periksa `error` (500 bila error).
- [ ] **Step 6: Tes** → PASS; `npm run typecheck`.
- [ ] **Step 7: Commit** `fix(sik): batasi verifikasi dan tautan laporan ke scope kab`.

### Task 3: Klaim atomik terima calon dan verifikasi (P2-05)

**Files:**
- Modify: `src/app/api/sik/calon-kejadian/[id]/terima/route.ts:44-156` (cek draf :44-46, insert lalu update :116-156)
- Modify: `src/app/api/sik/calon-kejadian/[id]/tolak/route.ts` (syarat klaim)
- Modify: `src/app/api/sik/verifikasi/route.ts:70-120`
- Create: `src/lib/sik/klaim.ts`, `src/lib/sik/klaim.test.ts`

**Interfaces:**
- Produces: `klaimLaluTulis<T>(langkah: { klaim: () => Promise<boolean>; tulis: () => Promise<T | null>; lepas: () => Promise<void> }): Promise<{ ok: true; value: T } | { ok: false; reason: "sudah_diklaim" | "tulis_gagal" }>`. Urutan: `klaim` false → `sudah_diklaim`; `tulis` null/throw → panggil `lepas`, `tulis_gagal`.

Alur terima. Status **tidak** boleh menjadi `diterima` sebelum `kejadian_id` ada, karena constraint `overlay_calon_kejadian_kejadian_id_status_check` (`supabase/migrations/20260915_overlay_calon_kejadian.sql:31-35`) menolaknya. Klaim memakai kolom `decided_at`/`decided_by` sambil status tetap `draf`:
- **klaim** = `update({ decided_by: userId, decided_at: now }).eq("id").eq("status","draf").or(\`decided_at.is.null,decided_at.lt.${now - 120 s}\`).select("id").maybeSingle()` → true bila baris kembali. Batas 120 detik membuat klaim dari proses yang mati tidak mengunci calon selamanya.
- **tulis** = insert `kejadian_operasi` + lokasi.
- **lepas** = `update({ decided_by: null, decided_at: null }).eq("id").eq("decided_by", userId).eq("status","draf")`.
- Setelah tulis sukses: `update({ status: "diterima", kejadian_id, kabupaten, kode_kabupaten, updated_at }).eq("id").eq("status","draf").eq("decided_by", userId)`; bila 0 baris (calon ditolak di tengah jalan), hapus kejadian yang baru dibuat lalu kembalikan 409.
- Klaim gagal → 409 `"bukan draf"`.
- Rute tolak (`src/app/api/sik/calon-kejadian/[id]/tolak/route.ts`) ikut memakai syarat klaim yang sama (`decided_at` kosong atau lebih tua dari 120 detik), supaya tolak tidak memotong terima yang sedang berjalan.

Alur verifikasi: tidak ada status klaim yang cocok tanpa migrasi, jadi kompensasi di akhir: setelah insert kejadian, update laporan `.is("kejadian_id", null)`; bila 0 baris, hapus kejadian yang baru dibuat dan kembalikan `{ kejadian_id: <yang tersimpan>, existing: true }`.

- [ ] **Step 1: Tes gagal** `klaim.test.ts`: klaim false → `sudah_diklaim` dan `tulis` tidak dipanggil; `tulis` melempar → `lepas` dipanggil sekali, `tulis_gagal`; sukses → `lepas` tidak dipanggil.
- [ ] **Step 2: Jalankan** → FAIL.
- [ ] **Step 3: Implementasi** `klaimLaluTulis`.
- [ ] **Step 4: Pakai di terima route**; hapus cek `calon.status !== "draf"` berbasis baca saja (biarkan sebagai pemeriksaan cepat, sumber kebenaran adalah klaim).
- [ ] **Step 5: Kompensasi di verifikasi route** seperti alur di atas.
- [ ] **Step 6: Tes** → PASS; jalankan ulang `src/lib/overlay-calon.test.ts` → PASS.
- [ ] **Step 7: Commit** `fix(sik): cegah kejadian ganda saat terima calon dan verifikasi bersamaan`.

### Task 4: PKD — pemilik tugas, transisi status, dan peran legacy (P2-06, P2-07)

**Files:**
- Create: `src/lib/sik/pkd-access.ts`, `src/lib/sik/pkd-access.test.ts`
- Modify: `src/app/api/sik/pkd/route.ts:113-213`
- Modify: `src/components/sik/DestanaAdminPanel.tsx:168-172`

**Interfaces:**
- Produces:
  - `type PkdAksi = "jawab" | "submit" | "kunci" | "buka" | "evaluasi" | "final"`
  - `type PkdTugasRef = { kode_desa_kelurahan: string; kode_kabupaten?: string | null; kabupaten?: string | null; status: string }`
  - `authorizePkdAksi(profile: AdminProfile | null, aksi: PkdAksi, tugas: PkdTugasRef): ScopeDecision`
  - `PKD_STATUS_ASAL: Record<PkdAksi, readonly string[]>`

Tabel transisi (status tabel `pkd_tugas`: draft, submitted, locked, in_review, returned, final):

| Aksi | Pelaku | Status asal yang sah |
| --- | --- | --- |
| jawab, submit | desa pemilik (`scopeDesa === kode_desa_kelurahan`), kab pemilik (`matchesKabScope`), provinsi/super | draft, returned |
| kunci | penilai PKD atau provinsi/super | submitted, in_review |
| buka | penilai PKD atau provinsi/super | submitted, in_review, locked |
| evaluasi | penilai PKD atau provinsi/super | locked, in_review |
| final | penilai PKD atau provinsi/super | locked, in_review |

Pelaku salah → 403; status asal salah → 409 `"status tugas tidak mengizinkan aksi ini"`. Pemeriksaan peran memakai `isPenilaiPkd(profile) || isProvinsiOps(profile)`.

- [ ] **Step 1: Tes gagal**: desa `kodeDesaKelurahan: "1101012001"` submit tugas desa lain → 403; submit tugas sendiri `final` → 409; submit `draft` → ok; legacy `role: "admin"` kunci `submitted` → ok; `admin_kabkota` kunci → 403; final dari `draft` → 409; evaluasi `locked` oleh penilai → ok.
- [ ] **Step 2: Jalankan** → FAIL.
- [ ] **Step 3: Implementasi** helper.
- [ ] **Step 4: Route**: untuk setiap aksi selain `ensure-tugas`, muat `pkd_tugas` (untuk `evaluasi`, lewat `pkd_jawaban.tugas_id`) sebelum menulis; 404 bila tidak ada; panggil helper; tambahkan `.in("status", PKD_STATUS_ASAL[aksi])` pada UPDATE status supaya transisi tetap bersyarat. Ganti tiga perbandingan `auth.profile.role !== "admin_provinsi"`.
- [ ] **Step 5: UI**: tombol "Submit mandiri" di `src/components/sik/DestanaAdminPanel.tsx:168-172` hanya tampil bila status tugas `draft` atau `returned`; route tetap sumber kebenaran (409).
- [ ] **Step 6: Tes** → PASS; jalankan ulang `src/lib/sik/destana-program.test.ts` dan `src/lib/destana-sot1-ux.test.ts` → PASS.
- [ ] **Step 7: Commit** `fix(sik): kunci transisi status PKD ke pemilik dan penilai`.

### Task 5: Resource — validasi kunci (P2-12) dan kunci statis opsional (P2-08)

Bagian kunci statis (P2-08) **hanya dikerjakan bila pemilik menjawab "ya" pada pertanyaan 4**. Tanpa itu, task ini hanya mengganti operator `in` dengan `Object.hasOwn`.

**Files:**
- Modify: `src/lib/sik/resource-scope.ts` (`authorizeResourceRow`, `isSikResourceKey:126`)
- Modify: `src/lib/sik/resource-scope.test.ts`
- Modify: `src/app/api/sik/resource/route.ts:48-50, 64-75, 109-125, 196-275`

**Interfaces:**
- Changes: `authorizeResourceRow(profile, mode, ctx, opts?: { write?: boolean })`; `ctx.header` bertipe `{ kode_kabupaten?; kabupaten?; fase_data?: string | null } | null`. Bila `opts.write` dan `ctx.header?.fase_data === "statis"` dan `!canLockStatis(profile)` → `{ ok: false, status: 409, error: "Data statis terkunci" }`. Pemeriksaan scope kab tetap didahulukan (403 sebelum 409).
- `isSikResourceKey` memakai `Object.hasOwn(RESOURCE_SCOPE_MODE, value)`; `parseResource` di route memakai `Object.hasOwn(RESOURCES, raw)`.

- [ ] **Step 1: Tes gagal**: kab, header `fase_data: "statis"`, `write: true` → 409; `write` tidak diset (GET) → ok; provinsi write statis → ok; kab lain + statis → 403; `isSikResourceKey("toString")` dan `("__proto__")` → false.
- [ ] **Step 2: Jalankan** `node --import tsx --test src/lib/sik/resource-scope.test.ts` → FAIL.
- [ ] **Step 3: Implementasi** di helper; `loadKejadianHeader` memilih `kode_kabupaten, kabupaten, fase_data`; `decideRow` meneruskan `{ write: true }` dari POST/PATCH/DELETE.
- [ ] **Step 4: Tes** → PASS; `npm run typecheck`.
- [ ] **Step 5: Commit** `fix(sik): resource menghormati kunci statis dan menolak kunci prototipe`.

### Task 6: Zona waktu dan validasi waktu (P2-09, P2-10, P2-11)

**Files:**
- Modify: `src/lib/sik/juklak.ts` (tambah fungsi di dekat `tarikhFromWaktu:204`)
- Modify: `src/lib/sik/map-kejadian.ts:14-23`
- Modify: `src/app/api/sik/public/route.ts:65-72`
- Modify: `src/lib/sik/schemas.ts:34`
- Modify: `src/app/api/sik/kejadian/route.ts:73`
- Test: `src/lib/sik/sik.test.ts` (tambah kasus)

**Interfaces:**
- Produces: `waktuWib(iso: string): { tanggal: string; jam: string } | null` (format `YYYY-MM-DD`, `HH:mm`, zona Asia/Jakarta; null bila tak terparse).

- [ ] **Step 1: Tes gagal** (jalankan dengan `TZ=UTC`):
  - `waktuWib("2026-03-10T05:00:00+07:00")` → `{ tanggal: "2026-03-10", jam: "05:00" }`; `waktuWib("bukan tanggal")` → null
  - `opsToKejadianRow` dengan waktu itu → `hari_tanggal "2026-03-10"`, `jam "05:00"`
  - `kejadianWizardSchema.safeParse({... waktu_kejadian: "kemarin sore"})` → `success: false`
- [ ] **Step 2: Jalankan** `TZ=UTC TSX_TSCONFIG_PATH=./tsconfig.test.json node --import tsx --test src/lib/sik/sik.test.ts` → FAIL.
- [ ] **Step 3: Implementasi** `waktuWib`; pakai di `map-kejadian.ts`.
- [ ] **Step 4: Skema**: `waktu_kejadian: z.string().min(8).refine((v) => !Number.isNaN(Date.parse(v)), "waktu_kejadian tidak valid")`. Di POST kejadian, bungkus `resolveTarikh` dengan try/catch → 400 sebagai pertahanan kedua.
- [ ] **Step 5: Public route**: tahun baris = `tarikhFromWaktu(row.waktu_kejadian).slice(0, 4)` (baris tak terparse dilewati); default tahun = tahun WIB sekarang; `tahun` yang diberikan tetapi bukan `^\d{4}$` → 400 `{ error: "tahun tidak valid" }`.
- [ ] **Step 6: Tes** → PASS.
- [ ] **Step 7: Commit** `fix(sik): tanggal kejadian dan filter tahun publik memakai WIB`.

### Task 7: Verifikasi akhir dan tinjauan

- [ ] **Step 1:** `npm run lint` → tanpa error baru; `npm run typecheck` → 0 error; `npm test` → semua lulus (≥ 1081 + tes baru).
- [ ] **Step 2:** `npm run build` → sukses (rute berubah).
- [ ] **Step 3:** Jalankan ulang repro hunt yang tidak masuk git, untuk memastikan semuanya berubah hijau: `TSX_TSCONFIG_PATH=./tsconfig.test.json node --import tsx --experimental-test-module-mocks --test qa-bug-hunt/repros/p2__kab_scope_write.test.ts qa-bug-hunt/repros/p2__routes_misc.test.ts` dan `TZ=UTC ... qa-bug-hunt/repros/p2__tz_and_keys.test.ts` → PASS, kecuali kasus P2-08 bila bagian opsional Task 5 tidak dikerjakan.
- [ ] **Step 4:** Cek manual konsol staf di `/id/admin/sik/kejadian` dan `/en/admin/sik/kejadian` (buat, ubah, terima calon), bila ada sesi staf lokal.
- [ ] **Step 5:** Tinjauan kode wajib menurut `AGENTS.md` (perbaikan data dan otorisasi) memakai `docs/agents/skills/requesting-code-review/SKILL.md`; perbaiki temuan Critical/Important.
- [ ] **Step 6:** Perbarui `docs/pengembangan/STATUS.md` dengan satu bagian tindak lanjut P2, lalu buka PR draf berbahasa Indonesia. Jangan merge.

## Pertanyaan untuk pemilik sebelum implementasi

1. **Tabel transisi PKD (Task 4)** disusun dari enum status dan alur route, bukan dari dokumen resmi. Mohon konfirmasi, terutama apakah `final` boleh dibuka kembali oleh provinsi (rencana ini: tidak).
2. **Fase `dinamis → statis` langsung** tanpa `diajukan` saat ini diizinkan untuk provinsi. Rencana ini tidak mengubahnya; beri tahu bila harus wajib lewat `diajukan`.
3. **RLS tabel SIK hanya `is_staff()`** (`supabase/migrations/20260907_sik_operasional.sql:800`). Akibatnya staf kab yang sama tetap bisa menulis lintas kab langsung lewat PostgREST dengan JWT sesinya; perbaikan di rencana ini menutup celah API dan konsistensi aplikasi, bukan batas keamanan penuh. Pengecualian: P2-01 tetap High karena rute verifikasi memakai service client (melewati RLS). Batas keamanan penuh memerlukan migrasi RLS baru dengan persetujuan tertulis di PR. Usulan: rencana terpisah setelah rencana ini.
4. **P2-08 (kunci statis untuk korban/pengungsi/kerusakan):** kontrak DB saat ini hanya mengunci `kejadian_operasi`, `kejadian_dampak`, dan `kejadian_lokasi` (`20260908_juklak_pelaporan.sql:121-170`), dan UI tidak mengirim status terkunci ke pengelola resource. Apakah tabel turunan lain juga harus ikut terkunci saat statis?
