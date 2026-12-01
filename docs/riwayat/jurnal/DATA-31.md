# DATA-31 — overlay wilayah sungai Aceh

Agent: data (dengan frontend untuk toolbar)
Status: selesai di cabang, menunggu tinjauan pemilik

## Niat

- Tujuan: overlay statis batas wilayah sungai (WS) sebagai konteks banjir.
- Sumber: Geoportal Aceh `Hosted/Wilayah_Sungai_Aceh/FeatureServer/0`, diambil 3 September 2026 (salinan dari proyek Insight Aceh pemilik). Kontainer agen tidak bisa menjangkau geoportal untuk mengambil ulang.

## Perubahan

| Berkas | Perubahan |
| --- | --- |
| `public/fixtures/overlays/wilayah-sungai-aceh.geojson` | 8 poligon WS, 69 KB, koordinat 5 desimal, metadata sumber |
| `src/lib/overlay-layers.ts`, `src/lib/types.ts` | Kunci `wilayahSungai`, grup toolbar baru "Hidrologi", `overlayAttribution` |
| `src/lib/overlay-live.ts`, `src/lib/layer-icons.ts`, `src/lib/feature-card.ts` | Loader statis, ikon, kartu "WILAYAH SUNGAI" |
| `src/components/map/MapOverlays.tsx` | Atribusi "Geoportal Aceh", opasitas isi 0,08 supaya tidak menutup peta |
| `messages/*.json` | `overlayGroupHidrologi`, `wilayahSungai`, `categoryWilayahSungai` |

## Bukti

```
node --import tsx --test src/lib/wilayah-sungai.test.ts   # 3 lulus
```

Bukan zona bahaya banjir. Tidak ada perubahan basis data.
