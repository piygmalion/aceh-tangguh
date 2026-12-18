---
paths:
  - "scripts/**"
  - "data/**"
  - "public/fixtures/**"
  - "public/tiles/**"
  - "src/lib/sumber-eksternal*"
  - "src/lib/*bmkg*"
  - "src/lib/*magma*"
  - "src/lib/*dibi*"
  - "src/lib/data-sources.ts"
  - ".github/workflows/*refresh*.yml"
---

# Data dan sumber eksternal

- Jangan mengarang kode Tatonas, zona KRB, angka korban, nomor darurat, atau koordinat. Bila data tidak ada, katakan tidak ada.
- Sumber gagal, tantangan Cloudflare, atau format berubah harus dilaporkan gagal. FeatureCollection kosong saat sumber gagal bukan keberhasilan. Tes kontrak ada di `src/lib/sumber-eksternal.test.ts` dengan fixture `src/test/fixtures/sumber/`.
- Jangan menghapus atau menimpa fixture, ubin yang di-commit, isi `data/`, atau berkas `*.db`. Regenerasi lewat skrip `package.json` yang ada (`build:*`, `refresh:*`) dan jelaskan di PR.
- Workflow data (`*-refresh.yml`, cuaca, DIBI, overlay) push ke `main` lewat deploy key `DATA_PUSH_DEPLOY_KEY`. Jangan mengubah mekanisme itu tanpa GO pemilik.
- Setiap sumber baru dicatat di `src/lib/data-sources.ts` beserta lisensi dan atribusinya, dan punya tes kontrak dengan fixture rekaman.
