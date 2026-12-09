import type { Locale } from "@/i18n/config";
import { DIRECTIONS, directionPath, LESSONS_PER_MONTH, type Direction, type DirectionSlug } from "./landing/directions";
import { directionSeoTitle } from "./seo";
import { CONTACTS, SITE_URL } from "./site";

// Structured data (schema.org JSON-LD) for search engines: who the school is, what the site is called,
// what courses it teaches. Only facts that are on the pages themselves: no ratings, awards or made-up numbers.

const ORGANIZATION_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;

/** Group size shown on every direction page */
const GROUP_SIZE = 6;
/** One group lesson is an hour */
const LESSON_HOURS = 1;
/** Shortest length of each direction in months, as the direction pages say («3–6 oy», «about 3 months a stage»…) */
const MIN_MONTHS: Record<DirectionSlug, number> = { kids: 3, code: 3, ai: 2, office: 2 };

const HOME_PATH: Record<Locale, string> = { uz: "/", ru: "/ru" };
const HOME_NAME: Record<Locale, string> = { uz: "Bosh sahifa", ru: "Главная" };

/** JSON for a <script type="application/ld+json">, safe to put inside HTML */
export function jsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** The school: one node, referenced by @id from the courses and the site */
export function organizationNode(description: string) {
  return {
    "@type": "EducationalOrganization",
    "@id": ORGANIZATION_ID,
    name: "codov",
    alternateName: ["Codov", "codov.uz"],
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/icons/icon-512.png`,
    image: `${SITE_URL}/og.png`,
    description,
    areaServed: { "@type": "Country", name: "Uzbekistan" },
    knowsLanguage: ["uz", "ru"],
    sameAs: [CONTACTS.instagram, CONTACTS.channel, CONTACTS.telegram && `https://t.me/${CONTACTS.telegram}`].filter(Boolean),
  };
}

/** The site itself: lets Google show «codov» as the site name above the results */
export function websiteNode(locale: Locale) {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: "codov",
    alternateName: ["Codov", "codov.uz"],
    url: `${SITE_URL}/`,
    inLanguage: locale,
    publisher: { "@id": ORGANIZATION_ID },
  };
}

/** One direction as a course: online, in both languages, groups up to six, the monthly group price */
export function courseNode(d: Direction, locale: Locale, description: string) {
  return {
    "@type": "Course",
    "@id": `${SITE_URL}${directionPath(d.slug, locale)}#course`,
    name: directionSeoTitle(d.slug, locale),
    description,
    url: `${SITE_URL}${directionPath(d.slug, locale)}`,
    inLanguage: locale,
    availableLanguage: ["uz", "ru"],
    provider: { "@id": ORGANIZATION_ID, "@type": "EducationalOrganization", name: "codov", url: `${SITE_URL}/` },
    offers: {
      "@type": "Offer",
      category: "Paid",
      price: d.pricePerMonth,
      priceCurrency: "UZS",
      priceSpecification: { "@type": "UnitPriceSpecification", price: d.pricePerMonth, priceCurrency: "UZS", unitText: "MONTH" },
    },
    hasCourseInstance: {
      "@type": "CourseInstance",
      courseMode: "Online",
      inLanguage: locale,
      maximumAttendeeCapacity: GROUP_SIZE,
      // Hours a month, for the shortest length of the direction
      courseSchedule: { "@type": "Schedule", duration: `PT${LESSONS_PER_MONTH * LESSON_HOURS}H`, repeatFrequency: "Monthly", repeatCount: MIN_MONTHS[d.slug] },
    },
  };
}

/** Home → direction: Google shows this path instead of the bare address */
export function breadcrumbNode(d: Direction, locale: Locale) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: HOME_NAME[locale], item: `${SITE_URL}${HOME_PATH[locale]}` },
      { "@type": "ListItem", position: 2, name: d.name, item: `${SITE_URL}${directionPath(d.slug, locale)}` },
    ],
  };
}

/** All four directions as a list of courses (the home page) */
export function courseListNode(name: string, locale: Locale) {
  return {
    "@type": "ItemList",
    name,
    itemListElement: DIRECTIONS.map((d, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: courseNode(d, locale, d.result[locale]),
    })),
  };
}

export function faqNode(items: { q: string; a: string }[]) {
  return {
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({ "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a } })),
  };
}
