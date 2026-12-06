import { ExternalLink, Plus } from "lucide-react";
import Image from "next/image";
import { format, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { DIRECTIONS } from "@/lib/landing/directions";
import type { Review, StudentWork, Teacher } from "@/lib/landing/showcase";
import { CONTACTS } from "@/lib/site";
import { WorkThumb } from "@/components/works/WorkThumb";
import { CountUp } from "./fx/CountUp";
import { Circle, Quarter, Square } from "./fx/Shapes";
import { LeadForm } from "./LeadForm";

export const reveal = (index: number) => ({ "--reveal-delay": `${Math.min(index, 5) * 60}ms` }) as React.CSSProperties;

/** `light`: the section is a dark band in the dark theme (light text there, normal text in the light theme) */
export function SectionTitle({ title, subtitle, light = false }: { title: string; subtitle?: string; light?: boolean }) {
  return (
    <div data-reveal className="mx-auto mb-5 max-w-2xl text-center md:mb-10">
      <h2 className="text-balance text-[1.6rem] font-extrabold leading-tight tracking-tight md:text-4xl">{title}</h2>
      {subtitle && <p className={`mt-3 text-lg ${light ? "text-muted dark:text-white/80" : "text-muted"}`}>{subtitle}</p>}
    </div>
  );
}

export function Faq({ id = "faq", title, items }: { id?: string; title: string; items: { q: string; a: string }[] }) {
  return (
    <div id={id} className="scroll-mt-20">
      <h2 className="mb-4 text-2xl font-extrabold tracking-tight md:text-3xl">{title}</h2>
      <div className="space-y-2">
        {items.map((item) => (
          <details key={item.q} className="group rounded-2xl border border-border bg-surface px-5">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-2.5 font-bold [&::-webkit-details-marker]:hidden">
              {item.q}
              <Plus size={20} className="shrink-0 text-muted transition-transform group-open:rotate-45" aria-hidden="true" />
            </summary>
            <p className="pb-4 text-base">{item.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}

/** The form card and the questions next to it: the last block of every page. */
export function LeadSection({
  t,
  locale,
  title,
  text,
  fixedDirection,
  faqTitle,
  faq,
}: {
  t: Dictionary;
  locale: Locale;
  title: string;
  text: string;
  fixedDirection?: { value: string; label: string };
  faqTitle: string;
  faq: { q: string; a: string }[];
}) {
  const directions = [...DIRECTIONS.map((d) => ({ value: d.lead, label: d.name })), { value: "UNKNOWN", label: t.leadForm.directionUnknown }];
  return (
    <section className="bg-background px-4 pb-8 pt-9 md:px-6 md:py-20">
      <div className="mx-auto grid max-w-6xl items-start gap-6 md:gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div id="yozilish" className="relative scroll-mt-20">
          {/* the logo's pieces peeking out from behind the form */}
          <Quarter size={84} color="#D9502A" rotate={-90} className="absolute -left-4 -top-5 md:-left-6 md:-top-6" />
          <Circle size={46} color="#F07A57" className="absolute -bottom-4 -right-3" />
          <div className="relative rounded-3xl border border-border bg-surface p-4 shadow-sm sm:p-5 md:p-8">
            <h2 className="text-2xl font-extrabold tracking-tight md:text-3xl">{title}</h2>
            <p className="mb-5 mt-2 text-muted">{text}</p>
            <LeadForm t={t.leadForm} locale={locale} directions={directions} fixed={fixedDirection} telegram={CONTACTS.telegram} />
          </div>
        </div>
        <Faq title={faqTitle} items={faq} />
      </div>
    </section>
  );
}

export function TeacherBlock({ teacher, t, locale }: { teacher: Teacher; t: Dictionary; locale: Locale }) {
  const initials = teacher.name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2);
  return (
    <section id="teacher" data-motion className="scroll-mt-20 overflow-hidden bg-background px-4 py-8 md:px-6 md:py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-7 md:grid-cols-[auto_minmax(0,1fr)] md:gap-16">
        {/* portrait (or initials) framed by the logo's pieces */}
        <div data-reveal className="relative mx-auto hidden size-64 md:block">
          <Quarter size={120} color="#D9502A" rotate={0} className="absolute -left-8 -top-8" />
          <Circle size={72} color="#F07A57" className="absolute -bottom-3 -right-3" />
          <Square size={30} color="#F07A57" rotate={14} className="absolute -right-6 top-6" />
          {teacher.photo ? (
            <Image src={teacher.photo} alt={teacher.name} width={256} height={256} className="relative size-full rounded-[2.5rem] object-cover" />
          ) : (
            <span
              aria-hidden="true"
              className="relative flex size-full items-center justify-center rounded-[2.5rem] bg-navy text-5xl font-extrabold text-white md:text-7xl"
            >
              {initials}
            </span>
          )}
        </div>
        <div>
          <p data-reveal className="text-sm font-bold uppercase tracking-[0.2em] text-muted">
            {t.landing.teacher.title}
          </p>
          <h2 data-reveal className="mt-2 flex items-center gap-3 text-[1.7rem] font-extrabold leading-tight tracking-tight md:text-5xl">
            {/* phones: a small portrait next to the name instead of the big one */}
            {teacher.photo ? (
              <Image src={teacher.photo} alt="" width={56} height={56} className="size-14 shrink-0 rounded-2xl object-cover md:hidden" />
            ) : (
              <span aria-hidden="true" className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-navy text-xl font-extrabold text-white md:hidden">
                {initials}
              </span>
            )}
            {teacher.name}
          </h2>
          <p data-reveal className="mt-3 max-w-2xl text-base md:mt-4 md:text-lg">
            {teacher.text[locale]}
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4 md:mt-8 md:gap-y-6">
            {teacher.facts.map((fact, index) => (
              <div key={fact.value} data-reveal style={reveal(index)} className="border-l-2 border-brand pl-4">
                <dt className="sr-only">{fact.label[locale]}</dt>
                <dd>
                  <span className="block text-3xl font-extrabold tracking-tight md:text-5xl" style={{ fontFamily: "var(--font-heading)" }}>
                    <CountUp value={fact.value} />
                  </span>
                  <span className="mt-1 block text-sm font-semibold text-muted">{fact.label[locale]}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

export function WorksAndReviews({ works, reviews, t, locale }: { works: StudentWork[]; reviews: Review[]; t: Dictionary; locale: Locale }) {
  if (works.length === 0 && reviews.length === 0) return null;
  const l = t.landing;
  const direction = (slug: string) => DIRECTIONS.find((d) => d.slug === slug)?.name ?? "";
  return (
    <section id="reviews" className="scroll-mt-20 bg-surface px-4 py-16 md:px-6 md:py-20">
      <div className="mx-auto max-w-6xl space-y-14">
        {works.length > 0 && (
          <div>
            <SectionTitle title={l.works.title} />
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {works.map((work, index) => (
                <li key={work.href ?? work.image} data-reveal style={reveal(index)} className="overflow-hidden rounded-2xl border border-border bg-background">
                  {work.code ? (
                    // A platform work, alive in a sandbox (same isolation as the portfolio thumbnails)
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-white">
                      <WorkThumb html={work.code.html} css={work.code.css} js={work.code.js} />
                    </div>
                  ) : (
                    work.image && <Image src={work.image} alt={work.title[locale]} width={600} height={375} loading="lazy" className="aspect-[16/10] w-full object-cover" />
                  )}
                  <div className="p-4">
                    <p className="font-extrabold">{work.title[locale]}</p>
                    <p className="mt-1 text-sm text-muted">
                      {[work.student, work.age && format(l.works.age, { age: work.age }), direction(work.direction)].filter(Boolean).join(" · ")}
                    </p>
                    {(work.url ?? work.href) && (
                      <a
                        href={work.url ?? work.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex min-h-11 items-center gap-1.5 font-bold underline underline-offset-2"
                      >
                        {l.works.open}
                        <ExternalLink size={16} />
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
        {reviews.length > 0 && (
          <div>
            <SectionTitle title={l.reviews.title} />
            <ul className="grid gap-5 md:grid-cols-3">
              {reviews.map((review, index) => (
                <li key={review.name + index} data-reveal style={reveal(index)} className="flex flex-col rounded-2xl border border-border bg-background p-5">
                  <p className="flex-1 text-base">«{review.text[locale]}»</p>
                  {review.image && <Image src={review.image} alt="" width={600} height={600} loading="lazy" className="mt-4 w-full rounded-xl" />}
                  {review.video && <video src={review.video} controls preload="none" className="mt-4 w-full rounded-xl" />}
                  <p className="mt-4 font-extrabold">{review.name}</p>
                  <p className="text-sm text-muted">
                    {review.who[locale]} · {direction(review.direction)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
