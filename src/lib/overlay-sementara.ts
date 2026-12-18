import type { OverlayLayerKey } from "./types";

/**
 * `source` value written by `prepareBahayaLayer` when the InaRISK ImageServer
 * is down and the fixture is filled from a coarse classified grid over
 * `ACEH_BBOX` instead (see docs/riwayat/jurnal/DATA-20.md).
 */
export const INARISK_BAHAYA_PLACEHOLDER_SOURCE = "aceh-bbox-classified-grid";

/**
 * Overlays whose committed fixture is still that placeholder grid. The map
 * labels them "Data sementara" so nobody reads the grid as InaRISK hazard.
 *
 * `overlay-sementara.test.ts` compares this list with the fixtures on disk:
 * once `node scripts/fetch-inarisk-bahaya.mjs` writes real InaRISK data, the
 * test fails until the key is removed here, so the label cannot outlive the
 * placeholder (and cannot be dropped while it is still there).
 */
export const OVERLAY_SEMENTARA_KEYS = [
  "inariskBahayaGempa",
  "inariskBahayaTsunami",
  "inariskBahayaLongsor",
  "inariskBahayaBanjir",
  "inariskBahayaKarhutla",
  "inariskBahayaGunungApi",
] as const satisfies readonly OverlayLayerKey[];

const SEMENTARA_SET = new Set<string>(OVERLAY_SEMENTARA_KEYS);

export function isOverlaySementara(key: OverlayLayerKey): boolean {
  return SEMENTARA_SET.has(key);
}
