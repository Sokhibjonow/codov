import { redirect } from "next/navigation";
import { getPreferredLocale } from "@/i18n/server";
import { directionPath, type DirectionSlug } from "@/lib/landing/directions";

// Self sign-up is closed: accounts are opened by the teacher at the trial lesson. Old links from videos,
// posts and the Telegram bot (/register?kurs=js|start|ai) land on the trial lesson form instead.
const COURSE_DIRECTION: Record<string, DirectionSlug> = { js: "code", start: "code", ai: "ai" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ kurs?: string | string[] }> }) {
  const kurs = (await searchParams).kurs;
  const slug = COURSE_DIRECTION[(Array.isArray(kurs) ? kurs[0] : kurs)?.trim().toLowerCase() ?? ""];
  const locale = await getPreferredLocale();
  const page = slug ? directionPath(slug, locale) : locale === "ru" ? "/ru" : "/";
  redirect(`${page}#yozilish`);
}
