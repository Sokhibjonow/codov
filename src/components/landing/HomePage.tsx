import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { DIRECTIONS, directionPath } from "@/lib/landing/directions";
import { PLATFORM_SHOTS, reviewsFor, TEACHER, worksFor } from "@/lib/landing/showcase";
import { CONTACTS, SITE_URL } from "@/lib/site";
import type { ThemeMode } from "@/lib/theme";
import { FORM_ANCHOR, LandingShell } from "./LandingShell";
import { LeadSection, reveal, SectionTitle, TeacherBlock, WorksAndReviews } from "./parts";
import { ART_PANEL, DirectionArt } from "./DirectionArt";
import { FloatingShapes } from "./fx/FloatingShapes";
import { Circle, Quarter, Square } from "./fx/Shapes";
import { Tilt } from "./fx/Tilt";
import { HeroBuild } from "./HeroBuild";
import { PlatformShowcase } from "./PlatformShowcase";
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

/** The heading with its key words underlined by a hand-drawn coral stroke */
function Highlight({ text, word }: { text: string; word: string }) {
  const at = word ? text.indexOf(word) : -1;
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <span className="relative inline-block whitespace-nowrap">
        {word}
        <svg className="scribble absolute -bottom-2 left-0 h-3 w-full" viewBox="0 0 300 12" preserveAspectRatio="none" aria-hidden="true">
          <path d="M3 8 C 60 2, 120 11, 180 5 S 270 3, 297 7" fill="none" stroke="#F07A57" strokeWidth="5" strokeLinecap="round" />
        </svg>
      </span>
      {text.slice(at + word.length)}
    </>
  );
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

      {/* 1. First screen: the promise on the left, the product building itself on the right */}
      <section className="relative overflow-hidden bg-navy text-white">
        <FloatingShapes />
        <div className="relative mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-10 px-4 pb-14 pt-6 md:px-6 md:py-14 lg:min-h-[calc(100svh-13rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:py-10">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white py-1 pl-1.5 pr-3 text-sm font-extrabold text-navy">
              <Quarter size={18} color="#D9502A" />
              {l.hero.badge}
            </p>
            <h1
              className={`mt-5 text-balance font-extrabold leading-[1.12] tracking-tight md:text-[3.4rem] ${
                locale === "ru" ? "text-[1.55rem] sm:text-[2rem]" : "text-[1.8rem] sm:text-[2.2rem]"
              }`}
            >
              <Highlight text={l.hero.title} word={l.hero.highlight} />
            </h1>
            <p className="mt-4 max-w-xl text-base text-white/85 md:text-lg">
              {l.hero.lead}
              {/* Phones get two lines at most here, so the demo below still peeks out */}
              <span className="hidden sm:inline"> {l.hero.text}</span>
            </p>
            <div className="mt-7">
              <TrackedLink id="hero-cta" href={FORM_ANCHOR} event="cta_click" place="hero" className="cta group w-full sm:w-auto">
                {l.cta}
                <ArrowRight size={20} className="transition-transform group-hover:translate-x-1" />
              </TrackedLink>
              <p className="mt-3 text-sm text-white/75">{l.hero.under}</p>
            </div>
            <ul className="mt-7 grid gap-2.5 text-base text-white/90 sm:flex sm:flex-wrap sm:gap-x-6">
              {l.hero.facts.map((fact, index) => (
                <li key={fact} className="flex items-center gap-2.5">
                  {index === 0 ? <Square size={12} color="#F07A57" /> : index === 1 ? <Quarter size={12} color="#F07A57" /> : <Circle size={12} color="#F07A57" />}
                  {fact}
                </li>
              ))}
            </ul>
          </div>
          <div className="pb-4">
            <HeroBuild t={l.hero} />
          </div>
        </div>
      </section>

      {/* What we teach, running past */}
      <div className="marquee overflow-hidden border-b border-border bg-background py-4" aria-hidden="true">
        <div className="marquee-track gap-10">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0 items-center gap-10 pr-10">
              {l.marquee.map((word, index) => (
                <span key={word} className="flex items-center gap-10 whitespace-nowrap text-2xl font-extrabold tracking-tight text-foreground/80 md:text-3xl" style={{ fontFamily: "var(--font-heading)" }}>
                  {word}
                  {index % 3 === 0 ? <Quarter size={18} color="#D9502A" /> : index % 3 === 1 ? <Circle size={14} color="#F07A57" /> : <Square size={14} color="currentColor" />}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* 2. Four directions, each with its own little scene; no prices here */}
      <section id="directions" className="scroll-mt-20 bg-background px-4 py-12 md:px-6 md:pb-24 md:pt-16">
        <div className="mx-auto max-w-6xl">
          <SectionTitle title={l.directions.title} subtitle={l.directions.subtitle} />
          {/* phones: a row to swipe through, the next card peeking out; wider screens: a grid */}
          <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
            {DIRECTIONS.map((d, index) => (
              <li key={d.slug} data-reveal style={reveal(index)} className="w-[82%] shrink-0 snap-start scroll-ml-4 sm:w-auto">
                <Tilt className="h-full rounded-3xl">
                  <Link href={directionPath(d.slug, locale)} className="group flex h-full flex-col overflow-hidden rounded-3xl border border-border bg-surface">
                    <div className={`h-24 ${ART_PANEL[d.slug]} px-4 pt-3 md:h-32`}>
                      <DirectionArt slug={d.slug} />
                    </div>
                    <div className="flex flex-1 flex-col p-4 md:p-5">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <h3 className="whitespace-nowrap text-xl font-extrabold">{d.name}</h3>
                        <p className="text-sm font-bold text-muted">{d.age[locale]}</p>
                      </div>
                      <p className="mt-1.5 flex-1 text-base text-muted">{d.result[locale]}</p>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="rounded-lg bg-foreground/[0.06] px-2.5 py-1 text-sm font-bold">{l.directions.free}</span>
                        <span className="inline-flex min-h-11 items-center gap-1 font-bold">
                          {l.directions.more}
                          <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
                        </span>
                      </div>
                    </div>
                  </Link>
                </Tilt>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 3. The platform: three cabinets and Codic as living screens */}
      <section className="relative overflow-hidden bg-navy px-4 py-14 text-white md:px-6 md:py-24">
        <FloatingShapes variant="page" />
        <div className="relative mx-auto max-w-6xl">
          <SectionTitle title={l.platform.title} light />
          <PlatformShowcase platform={l.platform} shots={PLATFORM_SHOTS} />
          <p className="mt-10 flex items-center justify-center gap-2.5 text-center font-bold text-white/85">
            <Circle size={10} color="#F07A57" />
            {l.platform.line}
          </p>
        </div>
      </section>

      {/* 4. The teacher */}
      {TEACHER && <TeacherBlock teacher={TEACHER} t={t} locale={locale} />}

      {/* 5. Works and reviews: only real ones, hidden while there are none */}
      <WorksAndReviews works={works} reviews={reviews} t={t} locale={locale} />

      {/* The one coral strip with the call to sign up */}
      <section className="relative overflow-hidden bg-brand px-4 py-10 text-on-color md:px-6 md:py-14">
        <span className="fx-shape -right-10 -top-12" style={{ "--float": "7s" } as React.CSSProperties} aria-hidden="true">
          <Circle size={150} color="rgba(255,255,255,0.14)" />
        </span>
        <span className="fx-shape bottom-[-2.5rem] left-[38%] hidden md:block" style={{ "--float": "9s", "--spin": "-14deg" } as React.CSSProperties} aria-hidden="true">
          <Square size={70} color="rgba(20,27,45,0.16)" rotate={18} />
        </span>
        <div className="relative mx-auto flex max-w-6xl flex-col items-start gap-5 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">{l.strip.title}</h2>
            {/* 19px bold: large text, so white on coral meets the 3:1 contrast for large text */}
            <p className="mt-1 text-[1.2rem] font-bold leading-snug">{l.strip.text}</p>
          </div>
          <TrackedLink
            href={FORM_ANCHOR}
            event="cta_click"
            place="strip"
            className="group inline-flex min-h-12 items-center gap-2 rounded-xl bg-navy px-6 py-3 text-lg font-extrabold text-white transition-transform hover:-translate-y-0.5"
          >
            {l.ctaShort}
            <ArrowRight size={20} className="transition-transform group-hover:translate-x-1" />
          </TrackedLink>
        </div>
      </section>

      {/* 6. Form and five questions */}
      <LeadSection t={t} locale={locale} title={t.leadForm.title} text={t.leadForm.text} faqTitle={l.faq.title} faq={l.faq.items} />
    </LandingShell>
  );
}
