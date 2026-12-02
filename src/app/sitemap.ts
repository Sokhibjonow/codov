import type { MetadataRoute } from "next";
import { DIRECTIONS, directionPath } from "@/lib/landing/directions";
import { PRIVACY_PATH, SITE_URL } from "@/lib/site";

// Both language versions of every public page, linked to each other
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [
    { uz: "/", ru: "/ru", priority: 1 },
    ...DIRECTIONS.map((d) => ({ uz: directionPath(d.slug, "uz"), ru: directionPath(d.slug, "ru"), priority: 0.9 })),
  ];
  return [
    ...pages.flatMap(({ uz, ru, priority }) => {
      const languages = { uz: `${SITE_URL}${uz}`, ru: `${SITE_URL}${ru}` };
      return [
        { url: languages.uz, changeFrequency: "weekly" as const, priority, alternates: { languages } },
        { url: languages.ru, changeFrequency: "weekly" as const, priority, alternates: { languages } },
      ];
    }),
    { url: `${SITE_URL}${PRIVACY_PATH}`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
