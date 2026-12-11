import type { Metadata } from "next";
import { HomePage } from "@/components/landing/HomePage";
import { dictionaryFor } from "@/i18n/server";
import { landingMetadata } from "@/lib/seo";

export const metadata: Metadata = landingMetadata("uz");

// Built ahead and served from Vercel's edge cache: the page opens without waiting for the server. Students' works
// (the only database part) are refreshed every 5 minutes, and at once when a teacher or student changes them
// (portfolio-actions, setUserActive). Signed-in users reach their cabinet through «Kirish» (/login redirects them).
export const dynamic = "force-static";
export const revalidate = 300;

/** Uzbek home page: the site opens in Uzbek for everyone; Russian is one tap away (/ru). */
export default async function Home() {
  const { locale, t } = dictionaryFor("uz");
  return <HomePage t={t} locale={locale} theme={null} />;
}
