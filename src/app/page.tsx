import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { HomePage } from "@/components/landing/HomePage";
import { getDictionary, getPreferredLocale } from "@/i18n/server";
import { landingMetadata } from "@/lib/seo";
import { getSession } from "@/lib/session";
import { homePathFor } from "@/lib/session-token";
import { getThemeMode } from "@/lib/theme-server";

export const metadata: Metadata = landingMetadata("uz");

/**
 * Uzbek home page. Signed-in users go straight to their cabinet;
 * visitors who picked Russian before are sent to /ru.
 */
export default async function Home() {
  const session = await getSession();
  if (session) redirect(homePathFor(session.role));
  if ((await getPreferredLocale()) === "ru") redirect("/ru");

  const [{ locale, t }, theme] = await Promise.all([getDictionary(), getThemeMode()]);
  return <HomePage t={t} locale={locale} theme={theme} />;
}
