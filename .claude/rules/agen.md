---
paths:
  - "agen/**"
  - "docs/agents/**"
  - ".claude/**"
  - ".cursor/**"
  - "AGENTS.md"
  - "CLAUDE.md"
---

# Berkas instruksi agen

- `AGENTS.md` adalah sumber bersama untuk semua agen (Cursor, Claude, Hermes). Fakta proyek yang berlaku untuk semua agen ditulis di sana. `CLAUDE.md` memuatnya lewat `@AGENTS.md` dan hanya menambah hal khusus Claude Code.
- Jaga `CLAUDE.md` di bawah 200 baris. Aturan yang hanya berlaku untuk sebagian path ditaruh di `.claude/rules/<area>.md` dengan frontmatter `paths:` supaya hanya dimuat saat dibutuhkan.
- Satu baris per pelajaran, ditulis sebagai perintah yang bisa dicek, beserta alasannya bila tidak jelas. Hapus baris yang sudah tidak benar alih-alih menambah pengecualian.
- Skill ditulis untuk model: `description` menyebut kapan dipakai, isi memuat jebakan khusus proyek, bukan hal yang sudah jelas.
- `agen/penjaga` (eve) dan `agen/hermes` punya instruksi sendiri. Jangan menyalin aturannya ke sini. Ubah di tempatnya.
- Jangan menaruh secret, token, atau data pribadi di berkas instruksi. `CLAUDE.local.md` dan `.claude/settings.local.json` di-gitignore.
