import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HtmlLang } from "@/components/HtmlLang";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import type { Locale } from "@/i18n/config";
import { dictionaryFor } from "@/i18n/server";
import { getOferta, OFERTA_PATHS } from "@/lib/oferta";
import { SITE_TITLE } from "@/lib/site";

/** Title and address of the offer; nothing while its text is empty (the page is a 404 then). */
export function ofertaMetadata(locale: Locale): Metadata {
  const oferta = getOferta(locale);
  if (!oferta) return { robots: { index: false } };
  return {
    title: { absolute: `${oferta.title} · ${SITE_TITLE}` },
    // A legal text, like the privacy policy: open to read, kept out of search results
    robots: { index: false, follow: true },
    alternates: {
      canonical: OFERTA_PATHS[locale],
      // The other language only when its text is there too
      languages: Object.fromEntries((Object.keys(OFERTA_PATHS) as Locale[]).filter((l) => getOferta(l)).map((l) => [l, OFERTA_PATHS[l]])),
    },
  };
}

/** The public offer at /oferta and /ru/oferta; the address sets the language (static page). */
export function OfertaPage({ locale: pageLocale }: { locale: Locale }) {
  const { locale, t } = dictionaryFor(pageLocale);
  const oferta = getOferta(locale);
  if (!oferta) notFound();
  // Switching language moves to the other offer only when it exists; otherwise to that language's home page
  const paths = {
    uz: getOferta("uz") ? OFERTA_PATHS.uz : "/",
    ru: getOferta("ru") ? OFERTA_PATHS.ru : "/ru",
  };

  return (
    <div className="min-h-screen px-5 py-5 sm:px-10">
      <HtmlLang locale={locale} />
      <header className="mx-auto flex max-w-3xl items-center justify-between">
        <Link href={locale === "ru" ? "/ru" : "/"} aria-label={t.legal.home}>
          <Logo />
        </Link>
        <div className="flex items-center gap-2">
          <ThemeSwitcher initial={null} labels={t.common.theme} />
          <LanguageSwitcher current={locale} label={t.common.language} paths={paths} />
        </div>
      </header>

      <main className="mx-auto max-w-3xl py-10">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{oferta.title}</h1>
        {oferta.updated && <p className="mt-2 text-sm font-semibold text-muted">{oferta.updated}</p>}
        <div className="mt-6">
          {oferta.blocks.map((block, i) =>
            block.kind === "heading" ? (
              <h2 key={i} className="mt-10 text-xl font-extrabold">
                {block.text}
              </h2>
            ) : block.kind === "list" ? (
              <ul key={i} className="mt-3 list-disc space-y-2 pl-5 leading-relaxed marker:text-primary">
                {block.items.map((item, j) => (
                  <li key={j}>{item}</li>
                ))}
              </ul>
            ) : (
              <p key={i} className="mt-3 leading-relaxed">
                {block.text}
              </p>
            ),
          )}
        </div>
      </main>
    </div>
  );
}
