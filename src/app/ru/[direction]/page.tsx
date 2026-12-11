import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DirectionPage } from "@/components/landing/DirectionPage";
import { dictionaryFor } from "@/i18n/server";
import { DIRECTIONS, directionBySlug } from "@/lib/landing/directions";
import { directionMetadata } from "@/lib/seo";

type Props = { params: Promise<{ direction: string }> };

// Built ahead and served from Vercel's edge cache: the page opens without waiting for the server. Students' works
// (the only database part) are refreshed every 5 minutes, and at once when a teacher or student changes them
// (portfolio-actions, setUserActive). Signed-in users reach their cabinet through «Kirish» (/login redirects them).
export const dynamic = "force-static";
export const revalidate = 300;

// Only the four directions exist at this level; any other address is a 404
export const dynamicParams = false;
export function generateStaticParams() {
  return DIRECTIONS.map((d) => ({ direction: d.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const direction = directionBySlug((await params).direction);
  return direction ? directionMetadata(direction, "ru") : {};
}

/** Russian direction page: /ru/kids, /ru/code, /ru/ai, /ru/office. */
export default async function RuDirection({ params }: Props) {
  const direction = directionBySlug((await params).direction);
  if (!direction) notFound();
  const { locale, t } = dictionaryFor("ru");
  return <DirectionPage direction={direction} t={t} locale={locale} theme={null} />;
}
