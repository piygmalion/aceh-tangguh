import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import type { Feature, FeatureCollection, Point } from "geojson";
import { toFeatureCard } from "./feature-card";
import { displaySumberEntry, INARISK_BNPB_LABEL, INARISK_BNPB_SOURCE } from "./sumber-label";

const root = process.cwd();
const markers = JSON.parse(
  readFileSync(path.join(root, "public/fixtures/markers.geojson"), "utf8"),
) as FeatureCollection<Point>;
const health = markers.features.filter((f) => f.properties?.layer === "facHealth");
const inarisk = health.filter((f) => String(f.id).startsWith("INR-"));
const assessed = health.filter((f) => String(f.id).startsWith("FSK-"));

describe("DATA-29 InaRISK fasyankes", () => {
  it("keeps the 255 assessed FSK points and adds InaRISK points", () => {
    assert.equal(assessed.length, 255);
    assert.ok(inarisk.length >= 300, `only ${inarisk.length} InaRISK points`);
  });

  it("covers all 23 kab/kota", () => {
    const kab = new Set(health.map((f) => f.properties?.kabupaten_normalisasi));
    assert.equal(kab.size, 23);
  });

  it("InaRISK points stay inside the Aceh envelope with unique ids", () => {
    const ids = new Set<string>();
    for (const f of inarisk) {
      const [lng, lat] = f.geometry.coordinates;
      assert.ok(lat > 1.5 && lat < 6.3 && lng > 94.8 && lng < 98.5, String(f.id));
      assert.ok(!ids.has(String(f.id)), `duplicate ${f.id}`);
      ids.add(String(f.id));
    }
  });

  it("InaRISK points claim no status, damage, or phone", () => {
    for (const f of inarisk) {
      const p = f.properties ?? {};
      assert.equal(p.source, INARISK_BNPB_SOURCE);
      for (const key of ["status", "skala_kerusakan", "telp", "telepon"]) {
        assert.equal(p[key], undefined, `${f.id} has ${key}`);
      }
    }
  });

  it("feature card names InaRISK as the source", () => {
    assert.equal(displaySumberEntry(INARISK_BNPB_SOURCE), INARISK_BNPB_LABEL);
    const card = toFeatureCard(inarisk[0] as Feature);
    assert.deepEqual(card.sources, [INARISK_BNPB_LABEL]);
    const old = toFeatureCard(assessed[0] as Feature);
    assert.ok(!old.sources?.length);
  });
});
