import { ExternalLink, Plus } from "lucide-react";
import Image from "next/image";
import { format, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { DIRECTIONS } from "@/lib/landing/directions";
import type { Review, StudentWork, Teacher } from "@/lib/landing/showcase";
import { CONTACTS } from "@/lib/site";
import { LeadForm } from "./LeadForm";

export const reveal = (index: number) => ({ "--reveal-delay": `${Math.min(index, 5) * 60}ms` }) as React.CSSProperties;

export function SectionTitle({ title, subtitle, light = false }: { title: string; subtitle?: string; light?: boolean }) {
  return (
    <div data-reveal className="mx-auto mb-6 max-w-2xl text-center md:mb-10">
      <h2 className="text-balance text-[1.6rem] font-extrabold leading-tight tracking-tight md:text-4xl">{title}</h2>
      {subtitle && <p className={`mt-3 text-lg ${light ? "text-white/80" : "text-muted"}`}>{subtitle}</p>}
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
    <section className="bg-background px-4 py-10 md:px-6 md:py-20">
      <div className="mx-auto grid max-w-6xl items-start gap-8 md:gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div id="yozilish" className="scroll-mt-20 rounded-3xl border border-border bg-surface p-5 shadow-sm md:p-8">
          <h2 className="text-2xl font-extrabold tracking-tight md:text-3xl">{title}</h2>
          <p className="mb-5 mt-2 text-muted">{text}</p>
          <LeadForm t={t.leadForm} locale={locale} directions={directions} fixed={fixedDirection} telegram={CONTACTS.telegram} />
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
    <section id="teacher" className="scroll-mt-20 bg-background px-4 py-10 md:px-6 md:py-20">
      <div data-reveal className="mx-auto grid max-w-4xl grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 md:gap-x-10">
        {teacher.photo ? (
          <Image src={teacher.photo} alt={teacher.name} width={176} height={176} className="size-20 rounded-full object-cover md:row-span-2 md:size-44" />
        ) : (
          <span aria-hidden="true" className="flex size-20 items-center justify-center rounded-full bg-navy text-2xl font-extrabold text-white md:row-span-2 md:size-36 md:text-4xl">
            {initials}
          </span>
        )}
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.15em] text-muted">{t.landing.teacher.title}</p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight md:text-4xl">{teacher.name}</h2>
        </div>
        <div className="col-span-2 md:col-span-1 md:col-start-2">
          <p className="text-base md:text-lg">{teacher.text[locale]}</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {teacher.facts.map((fact) => (
              <li key={fact.uz} className="rounded-lg bg-foreground/[0.06] px-3 py-1.5 text-sm font-bold">
                {fact[locale]}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function WorksAndReviews({
  works,
  reviews,
  t,
  locale,
}: {
  works: StudentWork[];
  reviews: Review[];
  t: Dictionary;
  locale: Locale;
}) {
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
                <li key={work.image} data-reveal style={reveal(index)} className="overflow-hidden rounded-2xl border border-border bg-background">
                  <Image src={work.image} alt={work.title[locale]} width={600} height={375} loading="lazy" className="aspect-[16/10] w-full object-cover" />
                  <div className="p-4">
                    <p className="font-extrabold">{work.title[locale]}</p>
                    <p className="mt-1 text-sm text-muted">
                      {[work.student, work.age && format(l.works.age, { age: work.age }), direction(work.direction)].filter(Boolean).join(" · ")}
                    </p>
                    {work.url && (
                      <a href={work.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-1.5 font-bold underline underline-offset-2">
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
                  {review.image && (
                    <Image src={review.image} alt="" width={600} height={600} loading="lazy" className="mt-4 w-full rounded-xl" />
                  )}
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
