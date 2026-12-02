import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DirectionPage } from "@/components/landing/DirectionPage";
import { getDictionary } from "@/i18n/server";
import { DIRECTIONS, directionBySlug } from "@/lib/landing/directions";
import { directionMetadata } from "@/lib/seo";
import { getThemeMode } from "@/lib/theme-server";

type Props = { params: Promise<{ direction: string }> };

// Only the four directions exist at this level; any other address is a 404
export const dynamicParams = false;
export function generateStaticParams() {
  return DIRECTIONS.map((d) => ({ direction: d.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const direction = directionBySlug((await params).direction);
  return direction ? directionMetadata(direction, "ru") : {};
}

/** Russian direction page: /ru/kids, /ru/code, /ru/ai, /ru/office (the proxy fixes the language). */
export default async function RuDirection({ params }: Props) {
  const direction = directionBySlug((await params).direction);
  if (!direction) notFound();
  const [{ locale, t }, theme] = await Promise.all([getDictionary(), getThemeMode()]);
  return <DirectionPage direction={direction} t={t} locale={locale} theme={theme} />;
}
