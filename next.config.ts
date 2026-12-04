import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Loaded from node_modules at runtime instead of being bundled
  serverExternalPackages: ["exceljs"],
  // Fonts for the portfolio link picture: read from disk at request time, so not found by the tracer
  outputFileTracingIncludes: {
    "/p/*/opengraph-image": ["./assets/fonts/*.woff"],
  },
  // Opening the dev server from a phone on the local network or through a Cloudflare tunnel
  allowedDevOrigins: ["127.0.0.1", "192.168.0.19", "*.trycloudflare.com"],
  experimental: {
    serverActions: {
      // Student import files go through a server action (default limit is 1 MB).
      // Large uploads (materials, images) use /api/uploads instead.
      bodySizeLimit: "6mb",
      // Temporary public link through a Cloudflare quick tunnel
      allowedOrigins: ["*.trycloudflare.com"],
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
      {
        // The code editor (~4 MB): download once, then reuse from the browser cache
        source: "/monaco/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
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
