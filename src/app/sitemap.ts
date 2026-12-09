import type { MetadataRoute } from "next";
import { DIRECTIONS, directionPath } from "@/lib/landing/directions";
import { SITE_URL } from "@/lib/site";

// Only the pages meant to be found in search, both language versions linked to each other.
// Legal pages, sign-in and the gift PDFs are left out on purpose (they are noindex).
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [
    { uz: "/", ru: "/ru", priority: 1 },
    ...DIRECTIONS.map((d) => ({ uz: directionPath(d.slug, "uz"), ru: directionPath(d.slug, "ru"), priority: 0.9 })),
  ];
  return pages.flatMap(({ uz, ru, priority }) => {
    const languages = { uz: `${SITE_URL}${uz}`, ru: `${SITE_URL}${ru}`, "x-default": `${SITE_URL}${uz}` };
    return [
      { url: languages.uz, changeFrequency: "weekly" as const, priority, alternates: { languages } },
      { url: languages.ru, changeFrequency: "weekly" as const, priority, alternates: { languages } },
    ];
  });
}
