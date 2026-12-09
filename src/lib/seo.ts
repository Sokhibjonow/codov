import type { Metadata } from "next";
import type { Locale } from "@/i18n/config";
import { directionPath, type Direction, type DirectionSlug } from "./landing/directions";
import { SITE_URL } from "./site";

// What search engines and link previews (Telegram, Instagram) show for the public pages, per language.
// Preview pictures are 1200×630, one per page and language: public/og/<locale>-<page>.png.
// Titles stay near 60 characters and descriptions near 160, or Google cuts them off with «…».
// The words people search for go first («dasturlash kurslari», «IT kurslar onlayn», «курсы программирования»),
// the brand last: Google adds «codov» itself anyway.

const OG_LOCALE: Record<Locale, string> = { uz: "uz_UZ", ru: "ru_RU" };

type Seo = { title: string; description: string; keywords?: string[] };

const HOME: Record<Locale, Seo> = {
  uz: {
    title: "Dasturlash va IT kurslar onlayn, bepul sinov darsi | codov",
    description:
      "Bolalar va kattalar uchun onlayn dasturlash, AI va kompyuter kurslari: jonli o‘qituvchi, guruhda 6 kishigacha, o‘zbek va rus tilida. Birinchi sinov darsi bepul.",
    keywords: [
      "dasturlash kurslari",
      "onlayn dasturlash kurslari",
      "IT kurslar",
      "IT kurslar onlayn",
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
    title: "Курсы программирования онлайн, пробный урок бесплатно | codov",
    description:
      "Онлайн-курсы программирования и ИИ для детей и взрослых: живой преподаватель, группы до 6 человек, на узбекском и русском языке. Первый пробный урок — бесплатно.",
    keywords: [
      "курсы программирования",
      "онлайн курсы программирования",
      "IT курсы",
      "IT курсы онлайн",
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

const DIRECTION_SEO: Record<DirectionSlug, Record<Locale, Seo>> = {
  kids: {
    uz: {
      title: "Bolalar uchun dasturlash: Scratch va Roblox onlayn | codov",
      description:
        "7–16 yoshli bolalar uchun onlayn dasturlash: Scratch va Roblox’da o‘yin va multfilmlar yaratadi. Jonli o‘qituvchi, guruhda 6 kishigacha. Sinov darsi bepul.",
    },
    ru: {
      title: "Программирование для детей онлайн: Scratch и Roblox | codov",
      description:
        "Онлайн-программирование для детей 7–16 лет: создаёт свои игры и мультфильмы в Scratch и Roblox. Живой преподаватель, группы до 6 человек. Пробный урок бесплатно.",
    },
  },
  code: {
    uz: {
      title: "Dasturlash kurslari: HTML, CSS, JavaScript, React | codov",
      description:
        "Noldan onlayn dasturlash 12 yoshdan: HTML, CSS, JavaScript, React, Node.js, Telegram-botlar. O‘z loyihalari, guruhda 6 kishigacha. Sinov darsi bepul.",
    },
    ru: {
      title: "Курсы программирования: HTML, CSS, JavaScript, React | codov",
      description:
        "Программирование с нуля онлайн, от 12 лет: HTML, CSS, JavaScript, React, Node.js, Telegram-боты. Свои проекты, группы до 6 человек. Пробный урок бесплатно.",
    },
  },
  ai: {
    uz: {
      title: "Sun’iy intellekt kurslari onlayn: ChatGPT, Gemini | codov",
      description:
        "Sun’iy intellektdan o‘qish va ishda to‘g‘ri va xavfsiz foydalanish: aniq so‘rov, javobni tekshirish. 12 yoshdan, jonli o‘qituvchi bilan. Sinov darsi bepul.",
    },
    ru: {
      title: "Курсы ИИ онлайн: как работать с ChatGPT и Gemini | codov",
      description:
        "Грамотно и безопасно использовать ИИ в учёбе и работе: точные запросы, проверка ответов. От 12 лет, онлайн с живым преподавателем. Пробный урок бесплатно.",
    },
  },
  office: {
    uz: {
      title: "Kompyuter savodxonligi va Excel kurslari onlayn | codov",
      description:
        "Word, Excel, Google Sheets, PowerPoint va ko‘r usulda tez yozish: maktab o‘quvchilari va kattalar uchun onlayn kurs, jonli o‘qituvchi bilan. Sinov darsi bepul.",
    },
    ru: {
      title: "Курсы компьютерной грамотности и Excel онлайн | codov",
      description:
        "Word, Excel, Google Sheets, PowerPoint и слепая печать: онлайн-курс для школьников и взрослых с живым преподавателем. Пробный урок бесплатно.",
    },
  },
};

const HOME_PATHS: Record<Locale, string> = { uz: "/", ru: "/ru" };

function pageMetadata(locale: Locale, paths: Record<Locale, string>, page: string, seo: Seo): Metadata {
  const { title, description } = seo;
  const image = `/og/${locale}-${page}.png`;
  return {
    title: { absolute: title },
    description,
    ...(seo.keywords ? { keywords: seo.keywords } : {}),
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
  return pageMetadata(locale, HOME_PATHS, "home", HOME[locale]);
}

/** A direction page (/kids, /ru/kids…) in one language. */
export function directionMetadata(direction: Direction, locale: Locale): Metadata {
  const paths = { uz: directionPath(direction.slug, "uz"), ru: directionPath(direction.slug, "ru") };
  return pageMetadata(locale, paths, direction.slug, DIRECTION_SEO[direction.slug][locale]);
}

/** Search-result title of a direction page, also used as the course name in structured data */
export function directionSeoTitle(slug: DirectionSlug, locale: Locale) {
  return DIRECTION_SEO[slug][locale].title.replace(/ \| codov$/, "");
}
