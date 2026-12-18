---
name: catat-pelajaran
description: Tambahkan pelajaran ke CLAUDE.md atau .claude/rules setelah pemilik mengoreksi cara kerja atau Claude membuat kesalahan yang bisa terulang. Pakai juga saat pemilik bilang "ingat ini" untuk aturan repo.
argument-hint: "[pelajaran singkat]"
---

# Catat pelajaran

Tujuannya agar kesalahan yang sama tidak terulang di sesi berikutnya.

1. Rumuskan pelajaran sebagai satu perintah yang bisa dicek, dalam Bahasa Indonesia. Contoh: "Perubahan basis data produksi diserahkan sebagai berkas SQL untuk SQL Editor." Tambahkan alasan singkat bila tidak jelas.
2. Pilih tempat:
   - Berlaku untuk semua agen dan semua path: `AGENTS.md` (perlu disebut di PR karena dibaca Cursor dan Hermes juga).
   - Khusus Claude Code dan semua path: bagian "Jebakan yang sudah diketahui" di `CLAUDE.md`.
   - Hanya untuk sebagian path: `.claude/rules/<area>.md` yang cocok. Buat berkas baru dengan frontmatter `paths:` hanya bila tidak ada yang cocok, dan daftarkan di tabel `CLAUDE.md`.
3. Cari dulu baris yang sudah membahas hal yang sama. Perbarui baris itu, jangan menambah duplikat. Hapus baris yang sudah tidak benar.
4. Jaga `CLAUDE.md` di bawah 200 baris. Bila mendekati batas, pindahkan bagian khusus path ke `.claude/rules/`.
5. Jangan menulis secret, token, nama orang selain pemilik, atau data pribadi.
6. Masukkan perubahan ke PR yang sedang dikerjakan, atau buka PR kecil sendiri. Sebut di deskripsi PR apa yang dipelajari dan dari kejadian apa.
