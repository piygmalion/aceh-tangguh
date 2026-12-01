# Data InaRISK (snapshot 9 Agustus 2026)

Salinan CSV dari agen `_inarisk_aceh` di folder kerja pemilik (`sistem bencana\_inarisk_aceh\tables\csv\`). Sumbernya API publik InaRISK BNPB, provinsi `pcode=11`, diambil `2026-08-09T05:35Z`. Atribusi: BNPB InaRISK.

Kontainer agen tidak bisa menjangkau `inarisk.bnpb.go.id` (proxy menolak), jadi snapshot ini belum disegarkan. Untuk menyegarkan, jalankan `node src/run.js fetch --only points,agregat` di folder agen itu, salin CSV-nya ke sini, lalu jalankan ulang kedua skrip di bawah.

| Berkas | Isi | Dipakai oleh |
| --- | --- | --- |
| `fasilitas_puskesmas.csv` | 353 baris, 23 kab/kota | `scripts/import-inarisk-faskes.py` (DATA-29) |
| `fasilitas_rumahsakit.csv` | 62 baris, 22 kab/kota. Kolom `telp` tidak dibawa ke peta. | `scripts/import-inarisk-faskes.py` (DATA-29) |
| `agregat_risiko.csv` | 268 baris kab × jenis bencana | `scripts/build-paparan-inarisk.py` (DATA-30) |
| `agregat_bahaya.csv`, `agregat_kerentanan.csv` | Luas bahaya dan kerentanan per kab × jenis | Rujukan, belum dipakai |
| `master_bencana.csv` | Kode jenis bencana InaRISK | Rujukan |
| `faskes-dedup-log.csv` | Titik InaRISK yang dilewati karena sudah ada (FSK-*) atau baris ganda | Keluaran DATA-29 |
| `faskes-karantina.csv` | Titik di luar poligon kab > 2 km atau koordinat kembar beda nama | Keluaran DATA-29 |
| `faskes-cakupan.csv` | Jumlah titik `facHealth` per kab sebelum dan sesudah | Keluaran DATA-29 |

Catatan:

- `wilayah_code` InaRISK memakai urutan kode lama (mis. `1106` = Aceh Besar), bukan kode BPS. Gabungkan lewat nama kab, bukan kode.
- Kolom `kerugian_*_rp` di CSV adalah angka seperti yang diterbitkan InaRISK, dalam **juta rupiah**. Fixture paparan menamai kolomnya `*_juta_rp`.
- Titik `FSK-*` (penilaian dampak BPBA) tidak diubah. Titik InaRISK baru (`INR-*`) tidak membawa status operasional, tingkat kerusakan, atau nomor telepon.
