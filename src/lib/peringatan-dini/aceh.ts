import { ACEH_BBOX } from "@/lib/basemap";

/** Aceh kabupaten/kota names used to match MAGMA wilayah text. */
export const ACEH_WILAYAH_TERMS = [
  "aceh",
  "banda aceh",
  "sabang",
  "langsa",
  "lhokseumawe",
  "subulussalam",
  "simeulue",
  "aceh selatan",
  "aceh tenggara",
  "aceh timur",
  "aceh tengah",
  "aceh barat",
  "aceh besar",
  "pidie jaya",
  "pidie",
  "aceh utara",
  "aceh barat daya",
  "gayo lues",
  "aceh tamiang",
  "nagan raya",
  "aceh jaya",
  "bener meriah",
  "bireuen",
  "aceh singkil",
] as const;

export function isInsideAcehBbox(lon: number, lat: number): boolean {
  const [minLon, minLat, maxLon, maxLat] = ACEH_BBOX;
  return lon >= minLon && lon <= maxLon && lat >= minLat && lat <= maxLat;
}

/**
 * Bagian ACEH_BBOX yang masuk Sumatera Utara (Langkat, Karo, Dairi, Pakpak
 * Bharat, Tapanuli Tengah). Diturunkan dari batas darat
 * `public/fixtures/boundaries-aceh-kab.geojson`: wilayah di tenggara garis
 * batas Aceh, ditutup ke tepi timur dan selatan bbox, disederhanakan ±400 m.
 * Laut di barat Singkil dan Selat Malaka di utara Tamiang tetap dihitung Aceh.
 */
const SUMUT_DALAM_BBOX: ReadonlyArray<readonly [number, number]> = [
  [98.0636, 2.5856], [98.0853, 2.6035], [98.1107, 2.6113], [98.105, 2.6644],
  [98.0739, 2.7471], [98.1051, 2.7903], [98.0462, 2.8269], [98.0319, 2.8492],
  [97.9819, 2.8856], [97.9638, 2.9619], [97.9496, 2.9877], [97.8818, 3.0069],
  [97.9469, 3.0057], [97.944, 3.0431], [97.9303, 3.0631], [97.9467, 3.0746],
  [97.9611, 3.0659], [97.9805, 3.0796], [97.974, 3.1327], [97.943, 3.1751],
  [97.9413, 3.2055], [97.9149, 3.2437], [97.8734, 3.2529], [97.9129, 3.2632],
  [97.9228, 3.2492], [97.945, 3.2568], [97.9496, 3.2684], [97.9991, 3.2846],
  [98.0202, 3.316], [98.0143, 3.3494], [97.9969, 3.3718], [97.9627, 3.3828],
  [97.9496, 3.403], [97.9337, 3.4445], [97.9582, 3.4831], [97.9314, 3.4921],
  [97.9097, 3.5502], [97.8683, 3.571], [97.8444, 3.6612], [97.826, 3.6759],
  [97.8038, 3.7168], [97.8177, 3.7425], [97.7489, 3.7443], [97.8428, 3.7698],
  [97.8976, 3.8098], [97.9222, 3.8452], [97.9056, 3.9183], [97.9336, 3.8956],
  [97.9539, 3.8966], [97.9583, 3.9295], [97.99, 3.9418], [98.0152, 3.9631],
  [98.0367, 3.9565], [98.0275, 4.0195], [98.0407, 4.019], [98.0438, 4.0289],
  [98.0528, 4.1338], [98.0735, 4.1437], [98.0727, 4.1586], [98.0568, 4.1846],
  [98.0816, 4.1932], [98.0916, 4.2134], [98.0846, 4.2295], [98.0716, 4.2371],
  [98.0727, 4.2517], [98.0798, 4.2594], [98.1145, 4.2526], [98.1531, 4.2647],
  [98.1605, 4.2881], [98.211, 4.2988], [98.2174, 4.2902], [98.2514, 4.2887],
  [98.2796, 4.3306], [98.2799, 4.386], [98.2733, 4.3961], [98.2856, 4.412],
  [98.31, 4.412], [98.31, 1.99], [98.0846, 1.99], [98.0846, 2.2008],
  [98.1317, 2.1651], [98.1813, 2.2591], [98.1848, 2.3292], [98.147, 2.4239],
  [98.0945, 2.4849], [98.0788, 2.5831], [98.046, 2.5868],
];

function titikDalamPoligon(
  lon: number,
  lat: number,
  ring: ReadonlyArray<readonly [number, number]>,
): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Titik di daratan atau perairan Aceh: di dalam ACEH_BBOX tetapi bukan di
 * sudut tenggara bbox yang sudah Sumatera Utara. Bbox saja dulu ikut
 * meloloskan gempa dan titik panas di Langkat (P5-04).
 */
export function isInsideAcehWilayah(lon: number, lat: number): boolean {
  if (!isInsideAcehBbox(lon, lat)) return false;
  return !titikDalamPoligon(lon, lat, SUMUT_DALAM_BBOX);
}

export function mentionsAceh(text: string | null | undefined): boolean {
  if (!text) return false;
  const hay = text.toLowerCase();
  return ACEH_WILAYAH_TERMS.some((term) => hay.includes(term));
}

export function isAcehRelevant(opts: {
  lon?: number | null;
  lat?: number | null;
  texts?: Array<string | null | undefined>;
}): boolean {
  const { lon, lat, texts = [] } = opts;
  if (
    typeof lon === "number" &&
    Number.isFinite(lon) &&
    typeof lat === "number" &&
    Number.isFinite(lat) &&
    isInsideAcehWilayah(lon, lat)
  ) {
    return true;
  }
  return texts.some((t) => mentionsAceh(t));
}
