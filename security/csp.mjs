// Content-Security-Policy untuk semua halaman (SRS KNF-KAM-9).
// Dikirim sebagai Report-Only dulu: pelanggaran dilaporkan ke /api/csp-report,
// tidak ada yang diblokir. Setelah log bersih seminggu, ganti nama header di
// next.config.mjs menjadi Content-Security-Policy.
// 'unsafe-inline' pada script: Next menyisipkan skrip hidrasi tanpa nonce.
// Catatan 13 Des 2026: tiap halaman memicu laporan script-src untuk eval
// (tanpa 'unsafe-eval'). Cari sumbernya sebelum header ini ditegakkan.
const SUPABASE = "https://whojoxrbcdyotrpolgav.supabase.co";

const TILE_HOSTS = [
  "https://tiles.openfreemap.org",
  "https://server.arcgisonline.com",
  "https://tiles.maps.eox.at",
  "https://gibs.earthdata.nasa.gov",
];

export const CSP_DIRECTIVES = {
  "default-src": ["'self'"],
  "script-src": ["'self'", "'unsafe-inline'"],
  "style-src": ["'self'", "'unsafe-inline'"],
  "img-src": ["'self'", "data:", "blob:", "https:"],
  "font-src": ["'self'", "data:"],
  "connect-src": ["'self'", SUPABASE, SUPABASE.replace("https://", "wss://"), ...TILE_HOSTS],
  "worker-src": ["'self'", "blob:"],
  "child-src": ["'self'", "blob:"],
  "frame-ancestors": ["'self'"],
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
  "form-action": ["'self'"],
  "report-uri": ["/api/csp-report"],
};

export const CSP_HEADER_VALUE = Object.entries(CSP_DIRECTIVES)
  .map(([name, values]) => `${name} ${values.join(" ")}`)
  .join("; ");
