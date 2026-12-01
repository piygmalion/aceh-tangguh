import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import type { FeatureCollection } from "geojson";
import {
  OVERLAY_CATALOG,
  OVERLAY_LAYER_KEYS,
  OVERLAY_STATIC_FIXTURES,
  OVERLAY_TOOLBAR_GROUPS,
  overlayAttribution,
  parseOverlayLayers,
} from "./overlay-layers";
import { overlayVectorApiPath } from "./overlay-paths";
import { loadOverlayVector } from "./overlay-live";

const file = path.join(process.cwd(), "public/fixtures/overlays/wilayah-sungai-aceh.geojson");

describe("DATA-31 wilayah sungai overlay", () => {
  it("fixture has the 8 Aceh WS polygons with Geoportal lineage, under 150 KB", () => {
    const raw = readFileSync(file, "utf8");
    assert.ok(raw.length < 150_000, `${raw.length} bytes`);
    const fc = JSON.parse(raw) as FeatureCollection & { source?: string };
    assert.equal(fc.features.length, 8);
    assert.match(fc.source ?? "", /geoportal\.acehprov\.go\.id/);
    for (const f of fc.features) {
      assert.ok(["Polygon", "MultiPolygon"].includes(f.geometry.type));
      assert.equal(f.properties?.layer, "wilayahSungai");
      assert.match(String(f.properties?.title), /^WS /);
    }
  });

  it("is a registered static fill overlay in its own group", () => {
    assert.ok(OVERLAY_LAYER_KEYS.includes("wilayahSungai"));
    assert.equal(OVERLAY_CATALOG.find((r) => r.key === "wilayahSungai")?.kind, "fill");
    assert.equal(OVERLAY_STATIC_FIXTURES.wilayahSungai, "/fixtures/overlays/wilayah-sungai-aceh.geojson");
    assert.deepEqual(
      OVERLAY_TOOLBAR_GROUPS.find((g) => g.group === "hidrologi")?.options,
      ["wilayahSungai"],
    );
    assert.deepEqual(parseOverlayLayers("wilayahSungai,bogus"), ["wilayahSungai"]);
    assert.equal(overlayVectorApiPath("wilayahSungai"), "/api/overlay/static/wilayahSungai");
    assert.equal(overlayAttribution("wilayahSungai"), "Geoportal Aceh");
    assert.equal(overlayAttribution("inariskBahayaBanjir"), "InaRISK BNPB");
  });

  it("static loader serves the fixture", async () => {
    const fc = await loadOverlayVector("wilayahSungai");
    assert.equal(fc?.features.length, 8);
  });
});
