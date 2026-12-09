import type { NextConfig } from "next";

// Local runs only (dev server or next start on this computer): opening the site from a phone on the local network
// or through a temporary Cloudflare tunnel. Never on Vercel, where anyone could put a tunnel in front of the site.
const local = process.env.VERCEL !== "1";
const tunnels = local ? ["*.trycloudflare.com"] : [];

// On every response. Not a full Content-Security-Policy (the pages need inline scripts and many sources); student
// code has its own strict policy inside its frames (frameCsp in lib/preview.ts).
const securityHeaders = [
  // No other site may show codov pages in a frame (a fake page around a real sign-in); our own pages may
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  // Files are what their Content-Type says, never «sniffed» into HTML or scripts
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Other sites see only https://www.codov.uz, never the page path (tokens in /onlayn, /p links)
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Browsers remember: this site only over HTTPS, for two years (ignored over plain http on a local network)
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
];

const nextConfig: NextConfig = {
  // No «X-Powered-By: Next.js»: nobody needs to know the framework
  poweredByHeader: false,
  // Loaded from node_modules at runtime instead of being bundled
  serverExternalPackages: ["exceljs"],
  // Fonts for the portfolio link picture: read from disk at request time, so not found by the tracer
  outputFileTracingIncludes: {
    "/p/*/opengraph-image": ["./assets/fonts/*.woff"],
  },
  allowedDevOrigins: local ? ["127.0.0.1", "192.168.0.19", ...tunnels] : [],
  experimental: {
    serverActions: {
      // Student import files go through a server action (default limit is 1 MB).
      // Large uploads (materials, images) use /api/uploads instead.
      bodySizeLimit: "6mb",
      ...(tunnels.length ? { allowedOrigins: tunnels } : {}),
    },
  },
  async redirects() {
    return [
      {
        // The old Vercel address keeps working but always lands on the real domain
        source: "/:path*",
        has: [{ type: "host", value: "codov.vercel.app" }],
        destination: "https://www.codov.uz/:path*",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // The code editor (~4 MB): download once, then reuse from the browser cache
        source: "/monaco/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
      {
        // Gift PDFs are sent by the bot and the cabinet, not meant to be found in search on their own
        source: "/sovga/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        // Practice data for fetch lessons: students' pages run in sandboxed frames with an opaque
        // origin, so a same-server fetch is cross-origin for them
        source: "/media/api/:path*",
        headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
      },
    ];
  },
};

export default nextConfig;
