import { ArrowRight, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { DIRECTIONS, directionPath } from "@/lib/landing/directions";
import { PLATFORM_SHOTS, reviewsFor, TEACHER, worksFor } from "@/lib/landing/showcase";
import { CONTACTS, SITE_URL } from "@/lib/site";
import type { ThemeMode } from "@/lib/theme";
import { FORM_ANCHOR, LandingShell } from "./LandingShell";
import { LeadSection, reveal, SectionTitle, TeacherBlock, WorksAndReviews } from "./parts";
import { PlatformTabs } from "./PlatformTabs";
import { TrackedLink } from "./TrackedLink";

/** Search engines: the school, its four directions and the questions, in the page's language. */
function structuredData(t: Dictionary, locale: Locale) {
  const organization = {
    "@type": "EducationalOrganization",
    "@id": `${SITE_URL}/#organization`,
    name: "codov",
    url: SITE_URL,
    logo: `${SITE_URL}/icons/icon-512.png`,
    description: t.landing.footer,
    areaServed: "UZ",
    inLanguage: ["uz", "ru"],
    sameAs: [CONTACTS.instagram, CONTACTS.channel, CONTACTS.telegram && `https://t.me/${CONTACTS.telegram}`].filter(Boolean),
  };
  const courses = {
    "@type": "ItemList",
    name: t.landing.directions.title,
    itemListElement: DIRECTIONS.map((d, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "Course",
        name: `${d.name}: ${d.subtitle[locale]}`,
        description: d.result[locale],
        url: `${SITE_URL}${directionPath(d.slug, locale)}`,
        inLanguage: locale,
        provider: { "@id": `${SITE_URL}/#organization` },
      },
    })),
  };
  const faq = {
    "@type": "FAQPage",
    mainEntity: t.landing.faq.items.map((item) => ({ "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a } })),
  };
  return { "@context": "https://schema.org", "@graph": [organization, courses, faq] };
}

/**
 * The short home page: first screen, the four directions, the platform, the teacher, works and reviews,
 * the trial lesson form with five questions. Prices and details live on the direction pages.
 */
export function HomePage({ t, locale, theme }: { t: Dictionary; locale: Locale; theme: ThemeMode | null }) {
  const l = t.landing;
  const works = worksFor();
  const reviews = reviewsFor();

  return (
    <LandingShell
      t={t}
      locale={locale}
      theme={theme}
      paths={{ uz: "/", ru: "/ru" }}
      hasTeacher={Boolean(TEACHER)}
      hasReviews={works.length + reviews.length > 0}
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(t, locale)) }} />

      {/* 1. First screen */}
      <section className="relative overflow-hidden bg-navy text-white">
        <div aria-hidden="true" className="landing-drift absolute -right-32 -top-32 size-[28rem] rotate-12 rounded-[5rem] bg-brand/20" />
        <div className="relative mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-8 px-4 pb-10 pt-6 md:px-6 md:py-14 lg:min-h-[calc(100svh-13rem)] lg:grid-cols-2 lg:py-10">
          <div>
            <p className="inline-flex rounded-full bg-white px-3 py-1 text-sm font-extrabold text-navy">{l.hero.badge}</p>
            <h1
              className={`mt-4 text-balance font-extrabold leading-[1.15] tracking-tight md:text-5xl ${
                locale === "ru" ? "text-[1.5rem] sm:text-[1.9rem]" : "text-[1.75rem] sm:text-[2.1rem]"
              }`}
            >
              {l.hero.title}
            </h1>
            <p className="mt-4 max-w-xl text-base text-white/85 md:text-lg">
              {l.hero.lead}
              {/* Phones get two lines at most here, so the editor below still peeks out */}
              <span className="hidden sm:inline"> {l.hero.text}</span>
            </p>
            <div className="mt-6">
              <TrackedLink id="hero-cta" href={FORM_ANCHOR} event="cta_click" place="hero" className="cta w-full sm:w-auto">
                {l.cta}
                <ArrowRight size={20} />
              </TrackedLink>
              <p className="mt-3 text-sm text-white/75">{l.hero.under}</p>
            </div>
            <ul className="mt-6 grid gap-2 text-base text-white/90 sm:flex sm:flex-wrap sm:gap-x-5">
              {l.hero.facts.map((fact) => (
                <li key={fact} className="flex items-center gap-2">
                  <CheckCircle2 size={18} className="shrink-0 text-white/60" />
                  {fact}
                </li>
              ))}
            </ul>
          </div>

          {/* Editor + preview mock (kept from the first version of the page) */}
          <div className="relative mx-auto w-full max-w-lg pb-6 sm:pb-10" aria-hidden="true">
            <div className="overflow-hidden rounded-2xl bg-[#1e1e1e] shadow-2xl ring-1 ring-white/10">
              <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-3">
                <span className="size-3 rounded-full bg-[#ff5f57]" />
                <span className="size-3 rounded-full bg-[#febc2e]" />
                <span className="size-3 rounded-full bg-[#28c840]" />
                <span className="ml-3 font-mono text-xs text-white/50">index.html</span>
              </div>
              <pre className="overflow-x-auto p-5 pb-16 font-mono text-sm leading-relaxed text-[#d4d4d4] sm:pb-24">
                <code>
                  <span className="text-[#f5957a]">&lt;h1&gt;</span>
                  {l.hero.previewTitle}
                  <span className="text-[#f5957a]">&lt;/h1&gt;</span>
                  {"\n"}
                  <span className="text-[#f5957a]">&lt;button</span> <span className="text-[#9cdcfe]">class</span>=
                  <span className="text-[#ce9178]">&quot;btn&quot;</span>
                  <span className="text-[#f5957a]">&gt;</span>
                  Salom!
                  <span className="text-[#f5957a]">&lt;/button&gt;</span>
                  <span className="landing-caret ml-0.5 inline-block h-4 w-2 translate-y-0.5 bg-white/70" />
                </code>
              </pre>
            </div>
            <div className="landing-float absolute -right-2 bottom-0 w-56 rounded-2xl bg-white p-3.5 text-[#141B2D] shadow-2xl sm:-right-8 sm:w-60 sm:p-4">
              <p className="text-lg font-extrabold">{l.hero.previewTitle}</p>
              <span className="mt-2 inline-block rounded-lg bg-[#141B2D] px-3 py-1.5 text-sm font-bold text-white">Salom!</span>
              <p className="mt-3 flex items-center gap-1.5 text-xs font-bold text-[#15803d]">
                <CheckCircle2 size={14} />
                {l.hero.previewText}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Four directions, no prices */}
      <section id="directions" className="scroll-mt-20 bg-background px-4 py-10 md:px-6 md:pb-20 md:pt-12">
        <div className="mx-auto max-w-6xl">
          <SectionTitle title={l.directions.title} subtitle={l.directions.subtitle} />
          <ul className="grid gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-4">
            {DIRECTIONS.map((d, index) => (
              <li key={d.slug} data-reveal style={reveal(index)}>
                <Link
                  href={directionPath(d.slug, locale)}
                  className="group flex h-full flex-col rounded-2xl border border-border bg-surface px-4 py-3.5 transition-colors hover:border-foreground/30 md:p-5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 md:flex-col md:items-start">
                    <h3 className="whitespace-nowrap text-xl font-extrabold md:mt-1">{d.name}</h3>
                    <p className="text-sm font-bold text-muted md:-order-1">{d.age[locale]}</p>
                  </div>
                  <p className="mt-1 hidden text-base font-semibold md:block">{d.subtitle[locale]}</p>
                  <p className="mt-1 flex-1 text-base text-muted md:mt-2">{d.result[locale]}</p>
                  <div className="mt-2 flex items-center justify-between gap-2 md:mt-4">
                    <span className="rounded-lg bg-foreground/[0.06] px-2.5 py-1 text-sm font-bold">{l.directions.free}</span>
                    <span className="inline-flex min-h-11 items-center gap-1 font-bold underline-offset-4 group-hover:underline">
                      {l.directions.more}
                      <ArrowRight size={18} />
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 3. The platform: three cabinets and Codic */}
      <section className="bg-navy px-4 py-10 text-white md:px-6 md:py-20">
        <div className="mx-auto max-w-6xl">
          <SectionTitle title={l.platform.title} light />
          <PlatformTabs tabs={l.platform.tabs} shots={PLATFORM_SHOTS} shotAlt={l.platform.shotAlt} />
          <p className="mt-6 text-center font-bold text-white/80 md:mt-8">{l.platform.line}</p>
        </div>
      </section>

      {/* 4. The teacher */}
      {TEACHER && <TeacherBlock teacher={TEACHER} t={t} locale={locale} />}

      {/* 5. Works and reviews: only real ones, hidden while there are none */}
      <WorksAndReviews works={works} reviews={reviews} t={t} locale={locale} />

      {/* The one coral strip with the call to sign up */}
      <section className="bg-brand px-4 py-7 text-on-color md:px-6 md:py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-extrabold">{l.strip.title}</h2>
            {/* 19px bold: large text, so white on coral meets the 3:1 contrast for large text */}
            <p className="mt-1 text-[1.2rem] font-bold leading-snug">{l.strip.text}</p>
          </div>
          <TrackedLink
            href={FORM_ANCHOR}
            event="cta_click"
            place="strip"
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-navy px-6 py-3 text-lg font-extrabold text-white hover:bg-black"
          >
            {l.ctaShort}
            <ArrowRight size={20} />
          </TrackedLink>
        </div>
      </section>

      {/* 6. Form and five questions */}
      <LeadSection t={t} locale={locale} title={t.leadForm.title} text={t.leadForm.text} faqTitle={l.faq.title} faq={l.faq.items} />
    </LandingShell>
  );
}
