/**
 * Buang metadata dari video MP4/MOV (ISO BMFF / QuickTime) tanpa encode ulang.
 *
 * Ponsel menyimpan lokasi GPS, merek, dan model perangkat di kotak `udta`
 * (misalnya `©xyz`, `loci`) dan `meta` (kunci `com.apple.quicktime.location.ISO6709`),
 * serta XMP di kotak `uuid`. Kotak-kotak itu diganti menjadi kotak `free` dengan
 * isi nol, ukurannya tetap. Karena tidak ada byte yang bergeser, offset di
 * `stco`/`co64` tetap benar dan video tetap bisa diputar (P4-06).
 */

/** Kotak yang isinya metadata dan aman dikosongkan. */
const KOTAK_METADATA = new Set(["udta", "meta", "uuid", "XMP_"]);

/** Kotak wadah yang ditelusuri untuk mencari kotak metadata di dalamnya. */
const KOTAK_WADAH = new Set(["moov", "trak", "mdia", "minf", "moof", "traf", "edts"]);

const KEDALAMAN_MAKS = 8;

function tipeKotak(buf: Uint8Array, offset: number): string {
  return String.fromCharCode(buf[offset + 4], buf[offset + 5], buf[offset + 6], buf[offset + 7]);
}

function kosongkanKotak(buf: Uint8Array, start: number, headerLen: number, end: number): void {
  // Tipe diganti "free"; ukuran (termasuk ukuran 64-bit) dibiarkan.
  buf[start + 4] = 0x66; // f
  buf[start + 5] = 0x72; // r
  buf[start + 6] = 0x65; // e
  buf[start + 7] = 0x65; // e
  buf.fill(0, start + headerLen, end);
}

/**
 * Telusuri kotak di [from, to). Mengembalikan jumlah kotak yang dikosongkan,
 * atau null bila struktur tidak valid (ukuran kotak keluar batas).
 */
function telusuri(buf: Uint8Array, from: number, to: number, depth: number): number | null {
  if (depth > KEDALAMAN_MAKS) return 0;
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let offset = from;
  let dikosongkan = 0;
  let moovTerbaca = false;
  // Beberapa perekam menambah beberapa byte sampah di akhir berkas. Di tingkat
  // teratas, sampah setelah `moov` yang utuh diabaikan; tanpa `moov` berkas ditolak.
  const galat = (): number | null => (depth === 0 && moovTerbaca ? dikosongkan : null);
  while (offset + 8 <= to) {
    let size = view.getUint32(offset);
    let headerLen = 8;
    if (size === 1) {
      if (offset + 16 > to) return galat();
      const besar = view.getBigUint64(offset + 8);
      if (besar > BigInt(Number.MAX_SAFE_INTEGER)) return galat();
      size = Number(besar);
      headerLen = 16;
    } else if (size === 0) {
      size = to - offset;
    }
    if (size < headerLen || offset + size > to) return galat();
    const end = offset + size;
    const tipe = tipeKotak(buf, offset);
    if (KOTAK_METADATA.has(tipe)) {
      kosongkanKotak(buf, offset, headerLen, end);
      dikosongkan += 1;
    } else if (KOTAK_WADAH.has(tipe)) {
      const anak = telusuri(buf, offset + headerLen, end, depth + 1);
      if (anak === null) return null;
      dikosongkan += anak;
      if (tipe === "moov") moovTerbaca = true;
    }
    offset = end;
  }
  return dikosongkan;
}

function adaKotakTeratas(buf: Uint8Array, cari: string): boolean {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let offset = 0;
  while (offset + 8 <= buf.length) {
    if (tipeKotak(buf, offset) === cari) return true;
    let size = view.getUint32(offset);
    if (size === 1 && offset + 16 <= buf.length) size = Number(view.getBigUint64(offset + 8));
    if (size === 0 || size < 8) return false;
    offset += size;
  }
  return false;
}

export type HasilBersihVideo =
  | { ok: true; buffer: Uint8Array; dikosongkan: number }
  | { ok: false };

/**
 * Salinan video tanpa kotak metadata. `ok: false` bila struktur kotak tidak
 * terbaca; pemanggil sebaiknya menolak berkas itu daripada menyimpan apa adanya.
 */
export function bersihkanMetadataVideo(input: Uint8Array): HasilBersihVideo {
  const buf = new Uint8Array(input);
  if (buf.length < 8) return { ok: false };
  const hasil = telusuri(buf, 0, buf.length, 0);
  if (hasil === null) return { ok: false };
  // Video tanpa `moov` sama sekali tidak bisa diputar dan tidak bisa diperiksa.
  if (!adaKotakTeratas(buf, "moov")) return { ok: false };
  return { ok: true, buffer: buf, dikosongkan: hasil };
}
