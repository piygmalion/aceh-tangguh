#!/usr/bin/env python3
"""DATA-29: add InaRISK health facilities to the facHealth marker layer.

Sources (InaRISK BNPB, public API, snapshot 9 Aug 2026, see data/inarisk/README.md):
  data/inarisk/fasilitas_puskesmas.csv
  data/inarisk/fasilitas_rumahsakit.csv

Rules:
  * Existing facHealth points (FSK-*) are never changed or removed. They carry a
    post-disaster damage/status assessment that InaRISK does not have.
  * An InaRISK point that matches an existing point is skipped (dedup log).
  * A point outside Aceh, or more than --max-kab-km away from its stated
    kabupaten polygon, is quarantined, never moved.
  * New points get no status, no damage, and no phone number.

Idempotent: previous INR-* facHealth features are dropped and rebuilt.

  python3 scripts/import-inarisk-faskes.py            # rewrite fixture + logs
  python3 scripts/import-inarisk-faskes.py --dry-run  # counts only
  python3 scripts/import-inarisk-faskes.py --sql out.sql  # also write prod upsert SQL
"""
from __future__ import annotations

import argparse
import csv
import importlib.util
import json
import math
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MARKERS = ROOT / "public/fixtures/markers.geojson"
BOUNDARIES = ROOT / "public/fixtures/boundaries-aceh-kab.geojson"
SNAP_PATH = ROOT / "scripts/snap-offshore-disaster-markers.py"
DATA = ROOT / "data/inarisk"
SOURCE_TOKEN = "inarisk_bnpb"
SNAPSHOT_DATE = "2026-08-09"
ID_PREFIX = "INR-"

# Dedup thresholds (metres).
SAME_NAME_M = 1500.0
ANY_NAME_M = 60.0

KOTA = {"BANDA ACEH", "SABANG", "LANGSA", "LHOKSEUMAWE", "SUBULUSSALAM"}

STOP = {
    "puskesmas", "pkm", "uptd", "rsud", "rsu", "rs", "rumah", "sakit", "umum",
    "daerah", "kota", "kab", "kabupaten", "dr", "tk", "ii", "iv", "iii", "upt",
}


def category(jenis: str) -> str:
    j = (jenis or "").lower()
    if j.startswith("rs") or "rumah sakit" in j:
        return "rs"
    return "primer"


def load_point_in_geom():
    spec = importlib.util.spec_from_file_location("snap_offshore", SNAP_PATH)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.point_in_geom


ACRONYMS = {"rsud", "rsu", "rs", "rsia", "rsj", "rsgm", "rsk", "tni", "polri", "ad", "al", "au", "uptd", "pkm", "upt", "nad", "ri"}


def fix_commas(s: str) -> str:
    """InaRISK RS rows use ',' where '.' is meant ('Jl, Rimo Km,8')."""
    s = re.sub(r"(?<=\w),(?=\w)", ".", s or "")
    s = re.sub(r"\b(Jl|Km|Kab|Ds|Kec|Tk)\s*,\s*", r"\1. ", s, flags=re.I)
    return re.sub(r"\s+", " ", s).strip()


def title_case(s: str) -> str:
    s = re.sub(r"\s+", " ", (s or "").strip())

    def cap(m: re.Match) -> str:
        w = m.group(0)
        return w.upper() if w in ACRONYMS else w[:1].upper() + w[1:]

    return re.sub(r"[a-z]+", cap, s.lower())


def kab_display(raw: str) -> tuple[str, str]:
    """('Kabupaten Aceh Barat', 'Aceh Barat') from 'ACEH BARAT'."""
    up = re.sub(r"\s+", " ", raw.strip().upper())
    norm = title_case(up)
    return (f"Kota {norm}" if up in KOTA else f"Kabupaten {norm}", norm)


def name_tokens(s: str) -> set[str]:
    toks = re.findall(r"[a-z0-9]+", (s or "").lower())
    return {t for t in toks if t not in STOP and len(t) > 1}


def haversine_m(a: tuple[float, float], b: tuple[float, float]) -> float:
    lon1, lat1 = map(math.radians, a)
    lon2, lat2 = map(math.radians, b)
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 2 * 6371000 * math.asin(math.sqrt(h))


def ring_dist_m(pt, geom) -> float:
    polys = [geom["coordinates"]] if geom["type"] == "Polygon" else geom["coordinates"]
    best = float("inf")
    for poly in polys:
        for ring in poly:
            for x, y in ring[::3]:
                best = min(best, haversine_m(pt, (x, y)))
    return best


def read_rows():
    out = []
    with open(DATA / "fasilitas_puskesmas.csv", encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            out.append({
                "kode": r["kd_puskesmas"].strip(),
                "nama": r["nama_puskesmas"].strip(),
                "jenis": "Puskesmas",
                "alamat": r["alamat"].strip(),
                "kecamatan": r["kecamatan"].strip(),
                "kabupaten": r["kabupaten"].strip(),
                "lat": r["latitude"].strip(),
                "lng": r["longitude"].strip(),
                "dataset": "puskesmas",
            })
    with open(DATA / "fasilitas_rumahsakit.csv", encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            nama = fix_commas(r["nama_rs"])
            out.append({
                "kode": r["kode_rs"].strip(),
                "nama": nama,
                "jenis": "RSUD" if re.match(r"(?i)^rsud\b", nama) else "Rumah Sakit",
                "alamat": fix_commas(r["alamat"]),
                "kecamatan": r["kecamatan"].strip(),
                "kabupaten": r["kabupaten"].strip(),
                "lat": r["latitude"].strip(),
                "lng": r["longitude"].strip(),
                "dataset": "rumahsakit",
            })
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--max-kab-km", type=float, default=2.0)
    ap.add_argument("--sql", type=Path, default=None)
    args = ap.parse_args()

    point_in_geom = load_point_in_geom()
    bounds = json.loads(BOUNDARIES.read_text(encoding="utf-8"))
    kab_geom = {f["properties"]["name"].lower(): f["geometry"] for f in bounds["features"]}

    fc = json.loads(MARKERS.read_text(encoding="utf-8"))
    kept = [f for f in fc["features"] if not str(f.get("id", "")).startswith(ID_PREFIX)]
    existing = [
        f for f in kept if (f.get("properties") or {}).get("layer") == "facHealth"
    ]

    rows = read_rows()
    # Different facilities sharing one coordinate: at least one is wrong, and
    # we cannot tell which. Quarantine all of them.
    by_coord: dict[tuple, set[str]] = {}
    for r in rows:
        by_coord.setdefault((r["lat"], r["lng"]), set()).add(r["nama"].strip().lower())
    twin = {k for k, names in by_coord.items() if len(names) > 1}

    dedup_log, quarantine, new_features = [], [], []
    seen_ids: set[str] = set()
    seen_rows: set[tuple] = set()
    for r in rows:
        if (r["lat"], r["lng"]) in twin:
            quarantine.append({**r, "alasan": "koordinat_kembar_beda_nama"})
            continue
        row_key = (r["dataset"], r["kode"], r["nama"], r["lat"], r["lng"])
        if row_key in seen_rows:
            dedup_log.append({
                "inarisk_kode": r["kode"], "inarisk_nama": r["nama"], "existing_id": "",
                "existing_title": "", "jarak_m": 0, "aturan": "baris_ganda_inarisk",
            })
            continue
        seen_rows.add(row_key)
        try:
            lat, lng = float(r["lat"]), float(r["lng"])
        except ValueError:
            quarantine.append({**r, "alasan": "koordinat_kosong"})
            continue
        if not (1.5 < lat < 6.3 and 94.8 < lng < 98.5):
            quarantine.append({**r, "alasan": "di_luar_bbox_aceh"})
            continue
        if abs(lat - round(lat)) < 1e-9 or abs(lng - round(lng)) < 1e-9:
            quarantine.append({**r, "alasan": "koordinat_bulat"})
            continue
        kab_full, kab_norm = kab_display(r["kabupaten"])
        geom = kab_geom.get(kab_norm.lower())
        if geom is None:
            quarantine.append({**r, "alasan": "kab_tidak_dikenal"})
            continue
        pt = (lng, lat)
        if not point_in_geom(lng, lat, geom):
            d = ring_dist_m(pt, geom)
            if d > args.max_kab_km * 1000:
                quarantine.append({**r, "alasan": f"di_luar_kab_{d/1000:.1f}km"})
                continue

        toks = name_tokens(r["nama"])
        cat = category(r["jenis"])
        match = None
        # Existing points first, then InaRISK points already accepted this run.
        for f in existing + new_features:
            ex = tuple(f["geometry"]["coordinates"])
            d = haversine_m(pt, ex)
            if d > SAME_NAME_M:
                continue
            ex_toks = name_tokens(f["properties"].get("title", ""))
            same_cat = category(f["properties"].get("jenis", "")) == cat
            same_name = same_cat and bool(toks) and toks == ex_toks
            if same_name or (same_cat and d <= ANY_NAME_M):
                match = (f, d, same_name)
                break
        if match:
            f, d, same_name = match
            dedup_log.append({
                "inarisk_kode": r["kode"],
                "inarisk_nama": r["nama"],
                "existing_id": f.get("id"),
                "existing_title": f["properties"].get("title"),
                "jarak_m": round(d),
                "aturan": "nama_sama" if same_name else "jarak_dekat",
            })
            continue

        fid = f"{ID_PREFIX}{'PKM' if r['dataset'] == 'puskesmas' else 'RS'}-{r['kode']}"
        if fid in seen_ids:
            fid = f"{fid}-{len(seen_ids)}"
        seen_ids.add(fid)
        props = {
            "layer": "facHealth",
            "title": title_case(r["nama"]) if r["dataset"] == "puskesmas" and not r["nama"].lower().startswith("puskesmas") else title_case(r["nama"]),
            "jenis": r["jenis"],
            "kabupaten": kab_full,
            "kabupaten_normalisasi": kab_norm,
            "kecamatan": title_case(r["kecamatan"]),
            "alamat": r["alamat"] or None,
            "approx": False,
            "source": SOURCE_TOKEN,
            "inarisk_kode": r["kode"],
            "snapshot": SNAPSHOT_DATE,
        }
        if r["dataset"] == "puskesmas" and not props["title"].lower().startswith("puskesmas"):
            props["title"] = f"Puskesmas {props['title']}"
        new_features.append({
            "type": "Feature",
            "id": fid,
            "geometry": {"type": "Point", "coordinates": [round(lng, 6), round(lat, 6)]},
            "properties": {k: v for k, v in props.items() if v not in (None, "")},
        })

    kab_before = Counter(f["properties"].get("kabupaten_normalisasi") for f in existing)
    kab_after = kab_before + Counter(f["properties"]["kabupaten_normalisasi"] for f in new_features)
    print(f"existing facHealth: {len(existing)} in {len(kab_before)} kab")
    print(f"InaRISK added: {len(new_features)}  dedup: {len(dedup_log)}  quarantine: {len(quarantine)}")
    print(f"facHealth after: {len(existing) + len(new_features)} in {len(kab_after)} kab")

    if args.dry_run:
        return 0

    fc["features"] = kept + new_features
    MARKERS.write_text(json.dumps(fc, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    with open(DATA / "faskes-dedup-log.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["inarisk_kode", "inarisk_nama", "existing_id", "existing_title", "jarak_m", "aturan"])
        w.writeheader()
        w.writerows(dedup_log)
    with open(DATA / "faskes-karantina.csv", "w", newline="", encoding="utf-8") as f:
        fields = ["kode", "nama", "jenis", "kabupaten", "kecamatan", "lat", "lng", "dataset", "alasan"]
        w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
        w.writeheader()
        w.writerows(quarantine)
    with open(DATA / "faskes-cakupan.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["kabupaten", "sebelum", "sesudah"])
        for k in sorted(kab_after):
            w.writerow([k, kab_before.get(k, 0), kab_after[k]])

    if args.sql:
        def q(v):
            return "'" + str(v).replace("'", "''") + "'"
        lines = [
            "-- DATA-29: tambah fasilitas kesehatan InaRISK ke marker_features (layer facHealth).",
            "-- Aman diulang: upsert per id INR-*. Baris FSK-* tidak disentuh.",
            "begin;",
        ]
        for feat in new_features:
            p = feat["properties"]
            lng, lat = feat["geometry"]["coordinates"]
            lines.append(
                "insert into public.marker_features (id, layer, title, status, kabupaten, longitude, latitude, properties) values ("
                f"{q(feat['id'])}, 'facHealth', {q(p['title'])}, null, {q(p['kabupaten'])}, {lng}, {lat}, "
                f"{q(json.dumps(p, ensure_ascii=False))}::jsonb) on conflict (id) do update set "
                "title = excluded.title, kabupaten = excluded.kabupaten, longitude = excluded.longitude, "
                "latitude = excluded.latitude, properties = excluded.properties, updated_at = now();"
            )
        lines += [
            "update public.map_layers set description = 'Fasyankes: penilaian dampak BPBA ditambah puskesmas dan rumah sakit InaRISK BNPB (Agu 2026).' where key = 'facHealth';",
            "commit;",
            "-- Cek: select count(*), count(distinct kabupaten) from public.marker_features where layer = 'facHealth';",
            f"-- Harapan: {len(existing) + len(new_features)} baris, {len(kab_after)} kab/kota.",
        ]
        args.sql.write_text("\n".join(lines) + "\n", encoding="utf-8")
        print(f"wrote {args.sql}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
