# DATA-30 — paparan risiko InaRISK per kab/kota

Agent: data (dengan naskah analis dan blok frontend)
Status: selesai di cabang, menunggu tinjauan pemilik

## Naskah analis (pengganti AN-59)

- Yang ditampilkan: jiwa terpapar, luas wilayah berisiko, potensi kerugian fisik, potensi kerugian ekonomi, dan potensi kerusakan lingkungan, untuk satu kab/kota × satu jenis ancaman.
- Label wajib: "Paparan model InaRISK" dan catatan "bukan korban atau dampak kejadian". Jangan memakai kata korban, dampak, atau terdampak.
- COVID-19 dan "Multi Bahaya" dibuang. Sebelas jenis lain dipetakan ke kunci ancaman IRBI yang sudah dipakai aplikasi.
- Kerugian ditulis dalam juta rupiah sesuai InaRISK, lalu diformat ke miliar/triliun. Satuan tercatat di metadata fixture.
- Choropleth rate per penduduk ditunda: repo belum punya angka penduduk per kab yang bersumber jelas. Count tidak dipetakan sebagai choropleth.
- Bila InaRISK tidak punya baris (mis. gunung api hanya 8 kab), tampilkan "InaRISK tidak memuat paparan", bukan nol.

## Perubahan

| Berkas | Perubahan |
| --- | --- |
| `scripts/build-paparan-inarisk.py` | CSV → `public/fixtures/paparan-inarisk.json` (23 kab × ≤ 11 jenis) |
| `src/lib/paparan-inarisk.ts` | Tipe, `paparanFor` (gabung nama kab dengan atau tanpa "Kota"), `formatJutaRupiah` |
| `src/app/api/paparan/route.ts`, `src/lib/preview/public-api.ts` | `GET /api/paparan` dan padanan pratinjau statis |
| `src/components/analisis/AnalisisAncamanPanel.tsx` | Blok "Paparan model InaRISK" di kartu ancaman |
| `messages/id.json`, `messages/en.json` | 8 kunci `paparan*` |

## Bukti

```
node --import tsx --test src/lib/paparan-inarisk.test.ts   # 5 lulus
```

Tidak ada tabel baru dan tidak ada perubahan basis data.
