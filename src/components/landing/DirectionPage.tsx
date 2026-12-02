import { ArrowLeft, ArrowRight, BadgeCheck, CheckCircle2, Clock, PlayCircle, UserCheck, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CodicMascot } from "@/components/assistant/CodicMascot";
import { format, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { directionPath, formatSum, INDIVIDUAL_FROM_USD, lessonPrice, type Direction } from "@/lib/landing/directions";
import { PARENT_SHOT, reviewsFor, TEACHER, worksFor } from "@/lib/landing/showcase";
import { CONTACTS, SITE_URL } from "@/lib/site";
import type { ThemeMode } from "@/lib/theme";
import { FORM_ANCHOR, homePath, LandingShell } from "./LandingShell";
import { LeadSection, reveal, SectionTitle, WorksAndReviews } from "./parts";
import { TrackedLink } from "./TrackedLink";

const HOW_ICONS = [<PlayCircle key="live" size={24} />, <Clock key="rec" size={24} />, <UserCheck key="check" size={24} />, <CodicMascot key="codic" size={28} />];

/** One template for /kids, /code, /ai and /office: everything specific comes from the direction config. */
export function DirectionPage({ direction: d, t, locale, theme }: { direction: Direction; t: Dictionary; locale: Locale; theme: ThemeMode | null }) {
  const l = t.landing;
  const dl = l.direction;
  const works = worksFor(d.slug);
  const reviews = reviewsFor(d.slug);
  const lesson = lessonPrice(d);
  const prices = { price: formatSum(d.pricePerMonth), lesson: formatSum(lesson.amount), usd: INDIVIDUAL_FROM_USD, telegram: CONTACTS.telegram };
  const faq = [
    ...dl.faq.map((item) => ({ q: item.q, a: format(item.a, prices) })),
    ...d.faq.map((item) => ({ q: item.q[locale], a: item.a[locale] })),
  ];
  const structured = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Course",
        name: `${d.name}: ${d.subtitle[locale]}`,
        description: d.audience[locale],
        url: `${SITE_URL}${directionPath(d.slug, locale)}`,
        inLanguage: locale,
        provider: { "@type": "EducationalOrganization", name: "codov", url: SITE_URL },
        offers: { "@type": "Offer", category: "Paid", price: d.pricePerMonth, priceCurrency: "UZS" },
      },
      { "@type": "FAQPage", mainEntity: faq.map((item) => ({ "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a } })) },
    ],
  };

  return (
    <LandingShell
      t={t}
      locale={locale}
      theme={theme}
      paths={{ uz: directionPath(d.slug, "uz"), ru: directionPath(d.slug, "ru") }}
      hasTeacher={Boolean(TEACHER)}
      hasReviews={works.length + reviews.length > 0}
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured) }} />

      {/* First screen: for whom, what comes out in the end, sign up */}
      <section className="relative overflow-hidden bg-navy text-white">
        <div aria-hidden="true" className="landing-drift absolute -right-32 -top-32 size-[24rem] rotate-12 rounded-[5rem] bg-brand/20" />
        <div className="relative mx-auto max-w-4xl px-4 pb-12 pt-6 md:px-6 md:py-16">
          <Link href={`${homePath(locale)}#directions`} className="flex min-h-11 w-fit items-center gap-1.5 text-sm font-bold text-white/75 hover:text-white">
            <ArrowLeft size={16} />
            {dl.all}
          </Link>
          <p className="mt-3 inline-flex rounded-full bg-white px-3 py-1 text-sm font-extrabold text-navy">{l.directions.free}</p>
          <h1 className="mt-4 text-[2rem] font-extrabold leading-tight tracking-tight md:text-6xl">{d.name}</h1>
          <p className="mt-2 text-balance text-xl font-bold md:text-2xl">{d.subtitle[locale]}</p>
          <p className="mt-4 max-w-2xl text-base text-white/85 md:text-lg">{d.audience[locale]}</p>
          <p className="mt-2 max-w-2xl text-base text-white/85 md:text-lg">{d.outcome[locale]}</p>
          <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-base">
            <div className="flex gap-1.5">
              <dt className="text-white/70">{dl.age}:</dt>
              <dd className="font-bold">{d.age[locale]}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="text-white/70">{dl.duration}:</dt>
              <dd className="font-bold">{d.duration[locale]}</dd>
            </div>
          </dl>
          <div className="mt-6">
            <TrackedLink id="hero-cta" href={FORM_ANCHOR} event="cta_click" place={`hero-${d.slug}`} className="cta w-full sm:w-auto">
              {l.cta}
              <ArrowRight size={20} />
            </TrackedLink>
            <p className="mt-3 text-sm text-white/75">{l.hero.under}</p>
          </div>
        </div>
      </section>

      {/* Stages and their length */}
      <section className="bg-background px-4 py-14 md:px-6 md:py-20">
        <div className="mx-auto max-w-4xl">
          <SectionTitle title={dl.stagesTitle} subtitle={d.duration[locale]} />
          <ol className="space-y-3">
            {d.stages.map((stage, index) => (
              <li key={stage.name.uz} data-reveal style={reveal(index)} className="flex gap-4 rounded-2xl border border-border bg-surface p-5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-navy font-extrabold text-white">{index + 1}</span>
                <div>
                  <h3 className="flex flex-wrap items-center gap-2 text-lg font-extrabold">
                    {stage.name[locale]}
                    {stage.label && <span className="rounded-md bg-foreground/[0.06] px-2 py-0.5 font-mono text-xs font-bold text-muted">{stage.label}</span>}
                  </h3>
                  <p className="mt-1 text-base text-muted">{stage.text[locale]}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* How lessons go, Codic included */}
      <section className="bg-navy px-4 py-14 text-white md:px-6 md:py-20">
        <div className="mx-auto max-w-6xl">
          <SectionTitle title={dl.howTitle} subtitle={dl.howLine} light />
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {dl.how.map((item, index) => (
              <li key={item.title} data-reveal style={reveal(index)} className="rounded-2xl bg-white/[0.06] p-5 ring-1 ring-white/10">
                <span className="flex size-11 items-center justify-center rounded-xl bg-white/10">{HOW_ICONS[index]}</span>
                <h3 className="mt-4 text-lg font-extrabold">{item.title}</h3>
                <p className="mt-1 text-base text-white/85">{item.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {d.parentsBlock && (
        <section className="bg-background px-4 py-14 md:px-6 md:py-20">
          <div data-reveal className="mx-auto grid max-w-5xl items-center gap-8 md:grid-cols-2">
            <div>
              <h2 className="text-[1.6rem] font-extrabold tracking-tight md:text-4xl">{dl.parentsTitle}</h2>
              <p className="mt-3 text-base md:text-lg">{dl.parentsText}</p>
            </div>
            {PARENT_SHOT && (
              <Image src={PARENT_SHOT} alt={dl.parentsShotAlt} width={1200} height={750} loading="lazy" className="w-full rounded-2xl border border-border" />
            )}
          </div>
        </section>
      )}

      <WorksAndReviews works={works} reviews={reviews} t={t} locale={locale} />

      {/* What we promise: only what depends on us and on a student who did the programme */}
      <section className="bg-background px-4 py-14 md:px-6 md:py-20">
        <div className="mx-auto max-w-4xl">
          <SectionTitle title={dl.guaranteesTitle} />
          <ul className="grid gap-3 sm:grid-cols-2">
            {dl.guarantees.map((item, index) => (
              <li key={item} data-reveal style={reveal(index)} className="flex items-start gap-3 rounded-2xl border border-border bg-surface p-4 text-base font-semibold">
                <BadgeCheck size={22} className="mt-0.5 shrink-0" />
                {item}
              </li>
            ))}
          </ul>
          {d.careerHelp && (
            <div data-reveal className="mt-4 rounded-2xl border border-border bg-surface p-5">
              <p className="text-lg font-extrabold">{dl.careerHelp}</p>
              <p className="mt-1 text-base text-muted">{dl.careerNote}</p>
            </div>
          )}
        </div>
      </section>

      {/* Price, after the programme, works and guarantees */}
      <section id="price" className="scroll-mt-20 bg-surface px-4 py-14 md:px-6 md:py-20">
        <div className="mx-auto max-w-4xl">
          <SectionTitle title={dl.priceTitle} />
          <div className="grid gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div data-reveal className="rounded-3xl border-2 border-foreground/80 bg-background p-6">
              <p className="flex items-center gap-2 font-bold text-muted">
                <Users size={18} />
                {dl.group}
              </p>
              <p className="mt-3 text-4xl font-extrabold tracking-tight">
                {formatSum(d.pricePerMonth)} <span className="text-lg font-bold text-muted">{dl.perMonth}</span>
              </p>
              <p className="mt-1 text-base font-semibold">{format(lesson.exact ? dl.perLesson : dl.perLessonApprox, { price: formatSum(lesson.amount) })}</p>
              {d.priceNote && <p className="mt-1 text-base">{d.priceNote[locale]}</p>}
              <p className="mt-4 inline-flex rounded-lg bg-foreground/[0.06] px-3 py-1.5 font-extrabold">{dl.freeFirst}</p>
              <p className="mt-4 flex items-start gap-2 text-sm text-muted">
                <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
                {dl.refund}
              </p>
              <p className="mt-3 text-base font-bold">{format(dl.individual, { usd: INDIVIDUAL_FROM_USD })}</p>
            </div>
            {/* Self-paced study is not open yet: no button, no link */}
            <div data-reveal style={reveal(1)} className="rounded-3xl border border-dashed border-border p-6">
              <span className="rounded-md bg-foreground/[0.06] px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-muted">{dl.soon}</span>
              <p className="mt-3 text-lg font-extrabold">{dl.selfTitle}</p>
              <p className="mt-1 text-base text-muted">{dl.selfText}</p>
            </div>
          </div>
        </div>
      </section>

      {/* From the request to the group */}
      <section className="bg-background px-4 pt-14 md:px-6 md:pt-20">
        <div className="mx-auto max-w-6xl">
          <SectionTitle title={dl.startTitle} />
          <ol className="grid gap-4 md:grid-cols-3">
            {dl.start.map((step, index) => (
              <li key={step.title} data-reveal style={reveal(index)} className="rounded-2xl border border-border bg-surface p-5">
                <span className="text-3xl font-extrabold">{index + 1}</span>
                <h3 className="mt-1 text-lg font-extrabold">{step.title}</h3>
                <p className="mt-1 text-base text-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <LeadSection
        t={t}
        locale={locale}
        title={dl.formTitle}
        text={t.leadForm.text}
        fixedDirection={{ value: d.lead, label: d.name }}
        faqTitle={dl.faqTitle}
        faq={faq}
      />
    </LandingShell>
  );
}
