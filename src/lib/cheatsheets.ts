import type { Locale } from "@/i18n/config";
import type { DirectionSlug } from "./landing/directions";

// The direction cheat sheets the bot sends (one A4 PDF per direction and language, in public/sovga).
// They are made by scripts/cheatsheets/make.mts from scripts/cheatsheets/sheets.mjs.

export const CHEATSHEETS: { slug: DirectionSlug; emoji: string; name: string }[] = [
  { slug: "ai", emoji: "🤖", name: "Codov AI" },
  { slug: "code", emoji: "💻", name: "Codov Code" },
  { slug: "kids", emoji: "🧩", name: "Codov Kids" },
  { slug: "office", emoji: "📊", name: "Codov Office" },
];

export const cheatsheetFile = (slug: DirectionSlug, locale: Locale) => `codov-shpargalka-${slug}-${locale}.pdf`;
export const cheatsheetPath = (slug: DirectionSlug, locale: Locale) => `/sovga/${cheatsheetFile(slug, locale)}`;

export const isCheatsheetSlug = (value: string): value is DirectionSlug => CHEATSHEETS.some((c) => c.slug === value);
