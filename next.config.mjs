import createNextIntlPlugin from "next-intl/plugin";
import { CSP_HEADER_VALUE } from "./security/csp.mjs";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const isStaticExport =
  process.env.STATIC_EXPORT === "1" || process.env.GITHUB_PAGES === "1";

const pagesBase = (
  process.env.NEXT_PUBLIC_BASE_PATH ||
  process.env.PAGES_BASE_PATH ||
  "/aceh-tangguh"
).replace(/\/$/, "");

/** @type {import("next").NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Isolated dist when several `next dev` share one repo (avoids corrupt `.next`).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  transpilePackages: ["react-map-gl", "maplibre-gl"],
  // Vercel Functions do not serve `public/` via fs. Trace fixtures so API
  // fallbacks (`path.join(process.cwd(), "public/fixtures/...")`) keep working.
  experimental: {
    outputFileTracingIncludes: {
      "/api/**/*": ["./public/fixtures/**/*"],
      "/[locale]/**/*": ["./public/fixtures/**/*"],
    },
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
  webpack: (config) => {
    config.resolve.alias = { ...config.resolve.alias, "mapbox-gl": "maplibre-gl" };
    return config;
  },
  async headers() {
    if (isStaticExport) return [];
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(self)",
          },
          { key: "Content-Security-Policy-Report-Only", value: CSP_HEADER_VALUE },
        ],
      },
      {
        // Bundled PMTiles archives. MapLibre reads them with HTTP Range;
        // Vercel's static CDN answers Range natively (206), so only caching
        // and type are set here.
        source: "/tiles/:path*.pmtiles",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
          { key: "Content-Type", value: "application/octet-stream" },
        ],
      },
    ];
  },
  ...(isStaticExport
    ? {
        output: "export",
        trailingSlash: true,
        images: { unoptimized: true },
        basePath: pagesBase,
        assetPrefix: pagesBase,
      }
    : {}),
};

export default withNextIntl(nextConfig);
