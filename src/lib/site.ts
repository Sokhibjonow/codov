// Public address and texts for search engines and link previews.
export const SITE_URL = "https://www.codov.uz";
// Defaults for pages without their own texts (sign-in, legal pages); the public pages have theirs in lib/seo.ts.
export const SITE_TITLE = "codov — dasturlash va IT kurslar onlayn";
export const SITE_DESCRIPTION =
  "Bolalar va kattalar uchun onlayn dasturlash, AI va kompyuter kurslari: jonli o‘qituvchi, guruhda 6 kishigacha, o‘zbek va rus tilida. Birinchi sinov darsi bepul.";

/** Privacy policy and cookie list */
export const PRIVACY_PATH = "/maxfiylik";

/** Contacts on the public page; empty values are hidden (fill in to show the buttons). */
export const CONTACTS = {
  /** Telegram username without @ (sign-up and questions) */
  telegram: "codov_admin",
  /** Phone in international format */
  phone: "",
  /** How the phone is shown on the page, e.g. +998 90 123 45 67 */
  phoneLabel: "",
  instagram: "https://www.instagram.com/codovv",
  channel: "https://t.me/codovvv",
};
