import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Only the public pages are for search engines; the cabinets need a login anyway.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/ru", "/kids", "/code", "/ai", "/office", "/login", "/maxfiylik"],
      // /c/<code>: certificate check pages, shown only to those who have the link
      disallow: ["/admin", "/student", "/parent", "/api", "/files", "/results", "/logout", "/sovga", "/c/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
