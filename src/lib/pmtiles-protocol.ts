import maplibregl from "maplibre-gl";
import { Protocol } from "pmtiles";

let pmtilesProtocolReady = false;

/**
 * Daftarkan protokol `pmtiles://` di MapLibre sekali per halaman.
 * Setiap peta yang memakai `getBasemapStyle` harus memanggil ini, karena
 * basemap Aceh dilayani sebagai PMTiles; tanpanya peta tampil kosong.
 */
export function ensurePmtilesProtocol() {
  if (pmtilesProtocolReady || typeof window === "undefined") return;
  const protocol = new Protocol();
  maplibregl.addProtocol("pmtiles", protocol.tile);
  pmtilesProtocolReady = true;
}
