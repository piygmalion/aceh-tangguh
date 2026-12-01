# DATA-29 — fasilitas kesehatan InaRISK ke 23 kab/kota

Agent: data
Status: selesai di cabang, menunggu tinjauan pemilik

Sumber tiket: temuan folder lokal pemilik, 1 Desember 2026.

## Niat

- Tujuan: lapisan `facHealth` mencakup 23 kab/kota. Sebelumnya 255 titik di 15 kab/kota.
- Sumber: InaRISK BNPB, `data/inarisk/fasilitas_puskesmas.csv` (353) dan `fasilitas_rumahsakit.csv` (62), snapshot 9 Agustus 2026.
- Jangan menyentuh titik `FSK-*`. Jangan memakai `.data/drive-clean/_raw/faskes.xlsx` yang dikarantina. Jangan memindahkan koordinat.

## Perubahan

| Berkas | Perubahan |
| --- | --- |
| `scripts/import-inarisk-faskes.py` | Impor idempoten: gerbang bbox Aceh, poligon kab (toleransi 2 km), koordinat kembar beda nama, dedup terhadap FSK-* (nama sama ≤ 1,5 km atau kategori sama ≤ 60 m), lalu tulis fixture, log, dan SQL opsional |
| `public/fixtures/markers.geojson` | +310 titik `INR-PKM-*` / `INR-RS-*` |
| `data/inarisk/faskes-*.csv` | Log dedup (98), karantina (7), cakupan per kab |
| `src/lib/sumber-label.ts`, `src/lib/feature-card.ts` | Kartu titik InaRISK menampilkan sumber "InaRISK BNPB" |
| `src/lib/data-sources.ts`, `src/lib/map-layers-catalog.ts` | Entri sumber dan deskripsi lapisan |

Titik InaRISK tidak membawa status operasional, tingkat kerusakan, atau telepon. Kartu menampilkan "Tidak ada informasi" untuk tingkat kerusakan.

## Bukti

```
python3 scripts/import-inarisk-faskes.py
existing facHealth: 255 in 15 kab
InaRISK added: 310  dedup: 98  quarantine: 7
facHealth after: 565 in 23 kab
node --import tsx --test src/lib/inarisk-faskes.test.ts   # 5 lulus
```

## Produksi

Peta produksi membaca `marker_features`, bukan fixture. SQL upsert 310 baris diberikan ke pemilik untuk dijalankan di SQL Editor (`python3 scripts/import-inarisk-faskes.py --sql out.sql`).
