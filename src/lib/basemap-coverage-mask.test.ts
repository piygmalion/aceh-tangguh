import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ACEH_BBOX } from "./aceh-scope";
import {
  BRAND_BASEMAP_IDS,
  COVERAGE_MASK_FEATHER_DEG,
  COVERAGE_MASK_FEATHER_RINGS,
  COVERAGE_MASK_SOURCE,
  buildBrandBasemapStyle,
  buildEmptyBasemapStyle,
  coverageMaskGeoJson,
} from "./basemap-presets";

const STYLE_TILES = { acehOsmUrl: "https://cdn.example.com/aceh-osm.pmtiles" };

describe("Aceh coverage mask (tepi basemap)", () => {
  it("is an inline GeoJSON source, so the PMTiles archive is untouched", () => {
    for (const id of BRAND_BASEMAP_IDS) {
      const style = buildBrandBasemapStyle(id, STYLE_TILES);
      const src = style.sources[COVERAGE_MASK_SOURCE] as { type: string; data: unknown };
      assert.equal(src.type, "geojson");
      assert.equal(typeof src.data, "object", "no URL: nothing extra to fetch");
    }
  });

  it("paints the canvas then a water veil, below every label layer", () => {
    for (const id of BRAND_BASEMAP_IDS) {
      const style = buildBrandBasemapStyle(id, STYLE_TILES);
      const ids = style.layers.map((l) => l.id);
      const mask = ids.indexOf("basemap-coverage-mask");
      const veil = ids.indexOf("basemap-coverage-veil");
      const firstLabel = ids.findIndex((l) => l.startsWith("basemap-label-"));
      assert.ok(mask > ids.indexOf("basemap-water"), `${id}: mask above water`);
      assert.ok(mask > ids.indexOf("basemap-boundary-country"), `${id}: mask above boundaries`);
      assert.equal(veil, mask + 1);
      assert.ok(veil < firstLabel, `${id}: labels stay readable`);
      const bg = style.layers.find((l) => l.id === "basemap-background");
      const water = style.layers.find((l) => l.id === "basemap-water");
      assert.equal(style.layers[mask].paint?.["fill-color"], bg?.paint?.["background-color"]);
      assert.equal(style.layers[veil].paint?.["fill-color"], water?.paint?.["fill-color"]);
    }
  });

  it("is opaque outside ACEH_BBOX and fades out inside it", () => {
    const fc = coverageMaskGeoJson();
    assert.equal(fc.features.length, 1 + COVERAGE_MASK_FEATHER_RINGS);
    const [outside, ...rings] = fc.features;
    assert.equal(outside.properties.opacity, 1);
    const hole = outside.geometry.coordinates[1];
    const xs = hole.map(([x]) => x);
    const ys = hole.map(([, y]) => y);
    assert.deepEqual(
      [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
      [...ACEH_BBOX]
    );
    let prev = 1;
    for (const ring of rings) {
      assert.ok(ring.properties.opacity < prev, "opacity falls toward the interior");
      assert.ok(ring.properties.opacity > 0);
      prev = ring.properties.opacity;
    }
    const innermost = rings.at(-1)!.geometry.coordinates[1];
    const minX = Math.min(...innermost.map(([x]) => x));
    assert.ok(Math.abs(minX - (ACEH_BBOX[0] + COVERAGE_MASK_FEATHER_DEG)) < 1e-9);
  });

  it("is not added to the empty canvas fallback", () => {
    const style = buildEmptyBasemapStyle("light");
    assert.equal(style.sources[COVERAGE_MASK_SOURCE], undefined);
  });
});
