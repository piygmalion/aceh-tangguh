import { readFileSync } from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { OVERLAY_STATIC_FIXTURES } from "./overlay-layers";
import {
  INARISK_BAHAYA_PLACEHOLDER_SOURCE,
  OVERLAY_SEMENTARA_KEYS,
  isOverlaySementara,
} from "./overlay-sementara";
import type { OverlayLayerKey } from "./types";

function fixtureSource(publicPath: string): unknown {
  const file = path.join(process.cwd(), "public", publicPath);
  return (JSON.parse(readFileSync(file, "utf8")) as { source?: unknown }).source;
}

describe("overlay sementara (placeholder InaRISK hazard grid)", () => {
  it("labels exactly the fixtures that are still the placeholder grid", () => {
    const onDisk = Object.entries(OVERLAY_STATIC_FIXTURES)
      .filter(([, p]) => p && fixtureSource(p) === INARISK_BAHAYA_PLACEHOLDER_SOURCE)
      .map(([key]) => key)
      .sort();
    assert.deepEqual([...OVERLAY_SEMENTARA_KEYS].sort(), onDisk);
  });

  it("does not label real overlays", () => {
    assert.equal(isOverlaySementara("inariskSumateraFault" as OverlayLayerKey), false);
    assert.equal(isOverlaySementara("wilayahSungai" as OverlayLayerKey), false);
    assert.equal(isOverlaySementara("inariskBahayaBanjir"), true);
  });
});
