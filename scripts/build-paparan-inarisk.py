#!/usr/bin/env python3
"""DATA-30: build public/fixtures/paparan-inarisk.json from InaRISK aggregates.

Source: data/inarisk/agregat_risiko.csv (InaRISK BNPB, wilayah-vs-risiko per
kab/kota x jenis bencana, snapshot 9 Aug 2026). COVID-19 and "Multi Bahaya"
are dropped. Values are model exposure (paparan), not incident impact.

Kerugian columns are stored as InaRISK publishes them (juta rupiah); the
fixture records the unit in metadata so the UI never guesses it.

  python3 scripts/build-paparan-inarisk.py
"""
from __future__ import annotations

import csv
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "data/inarisk/agregat_risiko.csv"
OUT = ROOT / "public/fixtures/paparan-inarisk.json"

# InaRISK nama_bencana -> IRBI ancaman key used across the app.
ANCAMAN = {
    "Banjir": "banjir",
    "Gempabumi": "gempabumi",
    "Tsunami": "tsunami",
    "Likuefaksi": "likuefaksi",
    "Tanah Longsor": "tanah_longsor",
    "Kebakaran Hutan & Lahan": "kebakaran_hutan_lahan",
    "Cuaca Ekstrim": "cuaca_ekstrem",
    "Kekeringan": "kekeringan",
    "Banjir Bandang": "banjir_bandang",
    "Gelombang Ekstrim dan Abrasi": "gelombang_ekstrim_abrasi",
    "Letusan Gunungapi": "letusan_gunung_api",
}
DROP = {"COVID 19", "Multi Bahaya"}


def num(v: str) -> int:
    v = (v or "").strip()
    return int(float(v)) if v else 0


def main() -> int:
    by_kab: dict[str, dict] = {}
    with open(SRC, encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            name = r["nama_bencana"].strip()
            if name in DROP:
                continue
            key = ANCAMAN.get(name)
            if key is None:
                raise SystemExit(f"unknown nama_bencana: {name}")
            kab = re.sub(r"^Kota\s+", "", r["wilayah"].strip())
            row = by_kab.setdefault(kab, {
                "kabupaten_kota": kab,
                "kode_inarisk": r["wilayah_code"].strip(),
                "paparan": {},
            })
            row["paparan"][key] = {
                "jiwa_terpapar": num(r["jiwa_terpapar"]),
                "luas_risiko_ha": num(r["luas_risiko_ha"]),
                "kerugian_fisik_juta_rp": num(r["kerugian_fisik_rp"]),
                "kerugian_ekonomi_juta_rp": num(r["kerugian_ekonomi_rp"]),
                "kerusakan_lingkungan_ha": num(r["lingkungan_ha"]),
            }
    payload = {
        "metadata": {
            "judul": "Paparan risiko bencana per kabupaten/kota (InaRISK)",
            "sumber": "BNPB InaRISK, agregat wilayah vs risiko (pcode 11)",
            "snapshot": "2026-08-09",
            "satuan_kerugian": "juta rupiah",
            "catatan": "Potensi paparan menurut model InaRISK pada kelas risiko sedang dan tinggi. Bukan korban, bukan dampak kejadian.",
            "kolom": {
                "jiwa_terpapar": "jiwa",
                "luas_risiko_ha": "hektare",
                "kerugian_fisik_juta_rp": "juta rupiah",
                "kerugian_ekonomi_juta_rp": "juta rupiah",
                "kerusakan_lingkungan_ha": "hektare",
            },
        },
        "kabupaten_kota": sorted(by_kab.values(), key=lambda r: r["kabupaten_kota"]),
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)}: {len(by_kab)} kab/kota")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
