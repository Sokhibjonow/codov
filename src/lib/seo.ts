import type { Metadata } from "next";
import type { Locale } from "@/i18n/config";
import { directionPath, type Direction } from "./landing/directions";
import { SITE_URL } from "./site";

// What search engines and link previews (Telegram, Instagram) show for the public pages, per language.
// Preview pictures are 1200×630, one per page and language: public/og/<locale>-<page>.png.

const OG_LOCALE: Record<Locale, string> = { uz: "uz_UZ", ru: "ru_RU" };

const HOME: Record<Locale, { title: string; description: string; keywords: string[] }> = {
  uz: {
    title: "Dasturlash va sun’iy intellekt kurslari onlayn, jonli o‘qituvchi bilan | codov",
    description:
      "Sayt yaratish va sun’iy intellekt bilan ishlashni o‘rganing: jonli o‘qituvchi bilan onlayn darslar, har bir ish tekshiriladi, yangi mavzu tushuntirishlari yozib olinadi va Telegram orqali yuboriladi. Birinchi sinov darsi bepul.",
    keywords: [
      "dasturlash kurslari",
      "onlayn dasturlash kurslari",
      "IT kurslar",
      "bolalar uchun dasturlash",
      "Scratch kurslari",
      "Roblox kurslari",
      "sun’iy intellekt kurslari",
      "AI kurslari",
      "HTML CSS o‘rganish",
      "JavaScript kurslari",
      "React kurslari",
      "kompyuter savodxonligi",
      "Excel kurslari",
      "codov",
    ],
  },
  ru: {
    title: "Курсы программирования и ИИ онлайн с живым преподавателем | codov",
    description:
      "Научитесь делать сайты и работать с ИИ: онлайн-уроки с живым преподавателем, каждая работа проверяется, объяснения новых тем записываются и приходят в Telegram. Первый пробный урок бесплатно.",
    keywords: [
      "курсы программирования",
      "онлайн курсы программирования",
      "IT курсы",
      "программирование для детей",
      "курсы Scratch",
      "курсы Roblox",
      "курсы искусственного интеллекта",
      "курсы ИИ",
      "курсы HTML и CSS",
      "курсы JavaScript",
      "компьютерная грамотность",
      "курсы Excel",
      "codov",
    ],
  },
};

const HOME_PATHS: Record<Locale, string> = { uz: "/", ru: "/ru" };

function pageMetadata(locale: Locale, paths: Record<Locale, string>, page: string, title: string, description: string): Metadata {
  const image = `/og/${locale}-${page}.png`;
  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical: paths[locale],
      languages: { uz: paths.uz, ru: paths.ru, "x-default": paths.uz },
    },
    openGraph: {
      type: "website",
      url: `${SITE_URL}${paths[locale]}`,
      siteName: "codov",
      title,
      description,
      locale: OG_LOCALE[locale],
      alternateLocale: [OG_LOCALE[locale === "uz" ? "ru" : "uz"]],
      images: [{ url: image, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/** The home page in one language, with links to the other language version. */
export function landingMetadata(locale: Locale): Metadata {
  const seo = HOME[locale];
  return { ...pageMetadata(locale, HOME_PATHS, "home", seo.title, seo.description), keywords: seo.keywords };
}

/** A direction page (/kids, /ru/kids…) in one language. */
export function directionMetadata(direction: Direction, locale: Locale): Metadata {
  const paths = { uz: directionPath(direction.slug, "uz"), ru: directionPath(direction.slug, "ru") };
  const title = `${direction.name}: ${direction.subtitle[locale]} | codov`;
  const description = `${direction.audience[locale]} ${direction.outcome[locale]}`;
  return pageMetadata(locale, paths, direction.slug, title, description);
}
