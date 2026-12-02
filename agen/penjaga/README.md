# Penjaga SIK Aceh

Agen operasional untuk SIK Aceh, dibangun dengan [eve](https://eve.dev) (framework agen Vercel). Agen ini berjalan sebagai proyek Vercel tersendiri dan punya tiga tugas:

| Tugas | Cara kerja |
| --- | --- |
| **Menjaga kesegaran data**, terutama dari API luar | Jadwal `pantau-kesegaran` tiap 30 menit membaca ledger overlay hidup (BMKG, MAGMA, SiPongi, Tatonas), cache cuaca BMKG, cache maritim, Daily Brief, fixture DIBI dan SiPongi, serta endpoint publik. Penilaian memakai ambang SRS KNF-KIN-8 yang diimpor langsung dari `src/lib/pantau/kesegaran.ts`. Putaran sehat tidak memanggil model. |
| **Melaporkan insiden** secepatnya | Temuan basi atau gagal membuka issue GitHub berlabel `insiden`, `penjaga`, `tingkat:kritis/peringatan`. Agen lalu menyelidiki (riwayat workflow, uji hulu dari `sin1`, commit terkait) dan menulis laporan investigasi di issue itu. Badan issue diperbarui otomatis, naik ke kritis dengan satu komentar eskalasi, dan ditutup otomatis setelah semua data pulih. |
| **Review kode setiap PR sebelum merge** | Saat PR dibuka (bukan draf), dibuka ulang, atau ditandai siap ditinjau, agen membaca diff, CI, dan aturan repo, lalu mengirim review GitHub dengan komentar per baris dan status commit `penjaga-sik/review`. Temuan blokir = `REQUEST_CHANGES` + status `failure` + label `penjaga:perlu-perubahan`; commit baru pada PR berlabel itu memicu review ulang. Agen tidak pernah APPROVE dan tidak pernah merge. |

Pemilik atau kolaborator juga bisa memanggil agen di komentar issue/PR mana pun dengan `@penjaga-sik …` (misalnya "`@penjaga-sik review ulang`" atau "`@penjaga-sik data apa yang basi sekarang?`"). Komentar dari akun di luar OWNER/MEMBER/COLLABORATOR diabaikan.

## Batas yang dikunci di kode

- Hanya-baca terhadap produksi: Supabase dibaca dengan kunci **anon** (tabel yang dibaca semuanya punya kebijakan SELECT publik). Tidak ada service role, tidak ada akses skema `cron`/`net`.
- Tidak ada alat untuk memicu workflow, POST ke rute cron, merge, atau APPROVE.
- `cek_url` hanya ke daftar host sumber data (`agent/lib/konfigurasi.ts`).
- Rute HTTP agen hanya menerima OIDC Vercel proyek ini dan `eve dev` lokal.
- Batas biaya per sesi di `agent/agent.ts`.

## Isi

```
agent/
  agent.ts                  model (AI Gateway) dan batas sesi
  instructions.md           identitas dan aturan keras
  channels/github.ts        pemicu review PR dan panggilan @penjaga-sik
  channels/eve.ts           rute HTTP (tertutup)
  schedules/pantau-kesegaran.ts   pemeriksaan tiap 30 menit
  lib/evaluasi.ts           penilaian kesegaran (murni, diuji)
  lib/insiden.ts            siklus hidup issue insiden (rencana murni, diuji)
  lib/ambil-snapshot.ts     bacaan Supabase anon, fixture, endpoint
  tools/                    periksa_kesegaran, insiden_terbuka, riwayat_workflow,
                            cek_url, status_ci_pr, mulai_review_pr, kirim_review_pr
  skills/                   pantau-kesegaran, laporan-insiden, sumber-eksternal,
                            debug-sistematis, review-pr (+ aturan repo, keamanan)
test/                       uji unit node:test
```

## Menjalankan secara lokal

Butuh Node 26 (minimal 24).

```bash
cd agen/penjaga
npm ci
npm run typecheck
npm test
npm exec -- eve dev        # TUI lokal; jadwal tidak jalan otomatis
curl -X POST http://localhost:2000/eve/v1/dev/schedules/pantau-kesegaran   # picu pemeriksaan sekali
```

Untuk `eve dev`, isi `.env.local` dengan `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (nilai publik yang sama dengan `.env.production` aplikasi) dan `GITHUB_TOKEN` (token fine-grained hanya untuk repo ini). Perhatikan: memicu jadwal secara lokal **benar-benar membuka/menutup issue** di repo.

## Memasang di Vercel (sekali, oleh pemilik)

1. **Proyek Vercel baru** dari repo ini dengan *Root Directory* `agen/penjaga`. Biarkan opsi "Include files outside the root directory" menyala, karena agen mengimpor `src/lib/pantau/kesegaran.ts`. Atau dari terminal: `cd agen/penjaga && npx eve link` lalu `npx eve deploy`.
2. **GitHub App lewat Vercel Connect:** dari `agen/penjaga`, jalankan `npx eve add channel/github`. Bila ditanya, pertahankan `agent/channels/github.ts` yang sudah ada (jangan ditimpa). Isi env `PENJAGA_GITHUB_CONNECTOR` dengan nama konektor yang dibuat (bawaan `github/penjaga-sik`).
   - Izin App: Issues (baca/tulis), Pull requests (baca/tulis), Commit statuses (baca/tulis), Contents (baca), Actions (baca), Checks (baca), Metadata (baca).
   - Event webhook: `issue_comment`, `pull_request`, `pull_request_review_comment`.
   - Pasang App hanya pada repo `piygmalion/aceh-tangguh`.
3. **Env proyek penjaga:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Opsional: `PENJAGA_REPO`, `PENJAGA_SITE_ORIGIN`, `PENJAGA_BOT_NAME` (bila slug App bukan `penjaga-sik`). Model lewat AI Gateway memakai OIDC Vercel, tanpa kunci API.
4. **Jangan dulu jadikan `penjaga-sik/review` status wajib** di branch protection `main`. Sebelum itu aman, review harus dikunci ke SHA saat mulai, setiap push harus memicu review ulang, dan jaringan sandbox harus dibatasi (Tahap 1 di dokumen desain Penjaga). Sampai saat itu status ini hanya informasi.

Jadwal berjalan lewat Vercel Schedules dengan nama `eve.pantau-kesegaran` (`vercel schedules executions list eve.pantau-kesegaran` untuk riwayat).

## Mengubah perilaku

- Ambang kesegaran: ubah `src/lib/pantau/kesegaran.ts` (dan SRS KNF-KIN-8), bukan di sini.
- Endpoint yang dipantau, host yang boleh diuji, workflow yang boleh dibaca: `agent/lib/konfigurasi.ts`.
- Model: `agent/agent.ts` (`anthropic/claude-sonnet-5`; ganti ke model yang lebih kuat bila review kurang tajam).
- Prosedur review dan laporan: berkas di `agent/skills/`.

Skill `debug-sistematis` disalin dari `docs/agents/skills/systematic-debugging` (MIT, obra/superpowers; lihat `LICENSE` di direktori skill dan `docs/agents/skills/ATRIBUSI.md`).
