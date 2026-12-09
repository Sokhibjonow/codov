import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// The public pages are open to search engines; the cabinets need a login anyway. Pages that must not show up in
// results but may be linked from elsewhere (privacy policy, sign-in, /c/ certificates, /p/ portfolios, /sovga gift
// PDFs) are NOT blocked here: a blocked address can still appear in Google as a bare link, because Google never
// sees its «noindex». They carry noindex themselves (page metadata, or the X-Robots-Tag header in next.config.ts).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/student", "/parent", "/api", "/files", "/results", "/logout"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
