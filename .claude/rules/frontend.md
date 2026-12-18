---
paths:
  - "src/app/**/*.tsx"
  - "src/components/**"
  - "src/hooks/**"
  - "messages/**"
  - "src/app/globals.css"
  - "tailwind.config.ts"
---

# Frontend

- Setiap teks yang pengguna baca lewat `next-intl`: tambah kunci di `messages/id.json` dan `messages/en.json` sekaligus. Merek tampilan selalu **SIK Aceh** (lihat `.cursor/rules/merek-tampilan.mdc`).
- Warna dari token CSS di `src/app/globals.css` (`--accent`, `--aksi`, `--merah-peudeung`, dan lainnya), bukan hex lepas. Konstanta data (forest, gold, orange) tidak di-alias ke token chrome. Tidak ada webfont baru.
- Aksesibilitas wajib: elemen interaktif berupa `button` atau `a` asli dengan nama aksesibel, fokus terlihat, dialog lewat Radix, gerak otomatis punya tombol jeda, kontras AA. Tautan lompat menuju `#konten`.
- Lantai ukuran teks 13px (`--type-floor`). Cek tampilan ponsel di bawah 640px.
- Tampilkan keadaan memuat, kosong, dan gagal secara jujur. Sumber gagal tidak boleh tampil sebagai "tidak ada kejadian".
- Sebelum klaim selesai, buka rute yang berubah di `/id/...` dan `/en/...` (path terlokalisasi di `src/i18n/routing.ts`). Untuk perubahan visual, sertakan tangkapan layar sebelum dan sesudah di PR.
