# Backlog Daily Brief — 1 Desember 2026

Status: **prioritas rendah, belum dikerjakan** (keputusan pemilik, 1 Desember 2026). Dicatat agar tidak hilang. Tidak ada kode untuk butir ini di `main`.

## P7-01 — kiriman WhatsApp berhenti di 50 pelanggan per hari

Sumber: bug hunt partisi P7, dicatat di SRS §cacat terbuka (KF-DB-1, KF-DB-2).

**Masalah.** `enqueueAndSend` di `src/lib/daily-brief/service.ts` mengantre semua pelanggan aktif, tetapi hanya membaca 50 baris `pending` (`.limit(50)`) lalu memasang `whatsapp_enqueued_at`. Pemanggilan berikutnya melihat stempel itu dan berhenti, sehingga pelanggan ke-51 dan seterusnya tidak pernah dikirimi. Barisnya tetap `pending`.

**Dampak.** Belum terasa: per 1 Desember 2026 pelanggan aktif = 1. Mulai terasa saat pelanggan lebih dari 50; tidak ada galat yang terlihat.

**Usulan perbaikan.**
1. Kirim semua baris `pending` dalam gelombang 50 sampai habis atau anggaran waktu ±45 detik habis (rute punya `maxDuration` 60).
2. Klaim per baris secara atomik (`pending` → `sent` dengan syarat masih `pending`) sebelum kirim, supaya pemanggilan tumpang-tindih tidak mengirim dobel. Tanpa migrasi status baru.
3. Bila brief sudah diantrekan tetapi masih ada `pending`, pemanggilan berikutnya (pg_cron atau cadangan Actions) melanjutkan sisa, bukan berhenti.
4. Uji dengan 120 pelanggan palsu: semua terkirim, lanjut setelah kehabisan waktu, tidak dobel saat paralel, gagal ditandai `failed`.

Draf kode dan uji pernah disiapkan (1 Desember 2026) tetapi tidak di-commit. Mulai lagi dari butir di atas saat diprioritaskan.

## Butir terkait (dari SRS, belum dijadwalkan)

- P7-03: pos Tatonas AMAN dilaporkan "melewati ambang".
- P7-05 (Medium): jendela gempa memakai hari kalender, bukan 24 jam.
- P7-02 (Low): kiriman ganda pada pemanggilan tumpang-tindih — ditutup oleh klaim `whatsapp_enqueued_at` di pengganti #163.
