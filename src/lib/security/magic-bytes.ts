export const ALLOWED_UPLOAD_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/quicktime",
]);

export const ALLOWED_LAPORAN_TIPE = new Set(["kejadian", "penanganan"]);
export const ALLOWED_UPLOAD_FIELDS = new Set(["foto", "video"]);

function ascii(bytes: Uint8Array, start: number, length: number): string {
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += String.fromCharCode(bytes[start + i] ?? 0);
  }
  return out;
}

/** Sniff a real MIME from magic bytes. Returns null when unrecognized. */
export function detectMimeFromMagic(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "image/png";
  }
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") {
    return "image/webp";
  }
  if (ascii(bytes, 0, 4) === "GIF8") return "image/gif";
  if (ascii(bytes, 4, 4) === "ftyp") {
    // Kotak ftyp juga dipakai HEIC, AVIF, M4A, dan lain-lain. Dulu semua brand
    // dianggap MP4, sehingga foto HEIC/AVIF ditolak sebagai "video" dan audio
    // lolos sebagai video (C5). Sekarang brand dicocokkan dengan daftar izin.
    return mimeFromFtypBrand(ascii(bytes, 8, 4));
  }
  return null;
}

const BRAND_MP4 = new Set(["isom", "iso2", "iso3", "iso4", "iso5", "iso6", "mp41", "mp42", "avc1", "M4V ", "MSNV", "dash", "3gp4", "3gp5", "3gp6", "3g2a"]);
const BRAND_AVIF = new Set(["avif", "avis"]);
const BRAND_HEIC = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"]);

export function mimeFromFtypBrand(brand: string): string | null {
  if (brand === "qt  ") return "video/quicktime";
  if (BRAND_MP4.has(brand)) return "video/mp4";
  if (BRAND_AVIF.has(brand)) return "image/avif";
  if (BRAND_HEIC.has(brand)) return "image/heic";
  return null;
}

export function extensionForMime(mime: string): string {
  switch (mime) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "video/mp4":
      return "mp4";
    case "video/quicktime":
      return "mov";
    default:
      return "bin";
  }
}

export function isAllowedUploadField(tipe: string, fieldKey: string): boolean {
  return ALLOWED_LAPORAN_TIPE.has(tipe) && ALLOWED_UPLOAD_FIELDS.has(fieldKey);
}
