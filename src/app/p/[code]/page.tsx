import { Award, ChevronRight, Maximize2, SearchX, Star } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { after } from "next/server";
import { Avatar } from "@/components/Avatar";
import { LessonMosaic, mosaicStates } from "@/components/learn/LessonMosaic";
import { WorkThumb } from "@/components/works/WorkThumb";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDay } from "@/lib/format";
import { pick } from "@/lib/learning";
import { findOpenPortfolio, loadPublicPortfolio, publicName, type PortfolioWork } from "@/lib/portfolio";
import { buildPreviewDocument, frameCsp, VIEW_SANDBOX } from "@/lib/preview";
import { requestOrigin } from "@/lib/request-origin";

type Props = { params: Promise<{ code: string }> };

const tashkentDay = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(date);
// Link previews (Telegram, WhatsApp…) and search engines are not visitors
const BOT = /bot|crawl|spider|preview|slurp|facebookexternalhit|whatsapp|vkshare|embedly|headless/i;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const { t } = await getDictionary();
  const portfolio = await findOpenPortfolio(code);
  // A child's page is for those who have the link, not for search engines
  const robots = { index: false, follow: false };
  if (!portfolio) return { title: t.portfolio.notFound, robots };
  const title = format(t.portfolio.metaTitle, { name: publicName(portfolio.user) });
  return {
    title: { absolute: title },
    description: t.portfolio.metaDescription,
    robots,
    openGraph: { type: "profile", siteName: "codov", title, description: t.portfolio.metaDescription, url: `/p/${portfolio.code}` },
    twitter: { card: "summary_large_image", title, description: t.portfolio.metaDescription },
  };
}

export default async function PortfolioPage({ params }: Props) {
  const { code } = await params;
  const [{ t, locale }, data, viewer] = await Promise.all([getDictionary(), loadPublicPortfolio(code), getCurrentUser()]);
  const tp = t.portfolio;

  if (!data)
    return (
      <div className="mx-auto mt-16 flex max-w-md flex-col items-center gap-3 text-center">
        <SearchX size={44} className="text-muted" />
        <p className="text-lg font-extrabold">{tp.notFound}</p>
      </div>
    );

  const { portfolio, name, works, featured, courses, certificates, lessonsDone, mainCourse } = data;
  const userAgent = (await headers()).get("user-agent") ?? "";
  // Students' pages run in a sandbox with an opaque origin; the policy also stops forms and outside requests
  const csp = frameCsp(await requestOrigin());
  if (viewer?.id !== portfolio.userId && !BOT.test(userAgent))
    after(() => prisma.portfolio.update({ where: { id: portfolio.id }, data: { views: { increment: 1 } } }).then(() => undefined));

  const since = formatDay(tashkentDay(portfolio.user.createdAt), locale, { month: "long", year: "numeric" });
  const stats = [
    { value: works.length, label: tp.statWorks },
    { value: lessonsDone, label: tp.statLessons },
    ...(certificates.length ? [{ value: certificates.length, label: tp.statCertificates }] : []),
    { value: since, label: tp.statSince, small: true },
  ];
  const rest = works.filter((w) => w.assignmentId !== featured?.assignmentId);
  const workHref = (w: PortfolioWork) => `/p/${portfolio.code}/${w.assignmentId}`;
  const where = (w: PortfolioWork) => pick(locale, w.assignment.lesson.module.course.titleUz, w.assignment.lesson.module.course.titleRu);

  return (
    <>
      <section className="student-hero relative mb-6 overflow-hidden rounded-3xl border border-border p-5 sm:p-7 md:p-10">
        <div className="relative grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-12">
          <div className="min-w-0">
            <div className="flex items-center gap-4">
              <Avatar name={name} size={64} />
              <div className="min-w-0">
                <p className="text-sm font-extrabold uppercase tracking-wide text-primary">{tp.student}</p>
                <h1 className="truncate text-3xl font-extrabold tracking-tight md:text-5xl">{name}</h1>
              </div>
            </div>
            <p className="mt-4 max-w-xl text-muted">{tp.honest}</p>
            <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-4">
              {stats.map((s) => (
                <div key={s.label}>
                  <dd className={`font-extrabold leading-none ${s.small ? "pt-2 text-lg md:text-xl" : "text-3xl md:text-4xl"}`}>{s.value}</dd>
                  <dt className="mt-1.5 text-xs font-bold text-muted">{s.label}</dt>
                </div>
              ))}
            </dl>
          </div>
          {mainCourse && mainCourse.total > 0 && (
            <div className="justify-self-start lg:justify-self-end">
              <LessonMosaic states={mosaicStates(mainCourse)} label={format(t.learn.progress, { done: mainCourse.done, total: mainCourse.total })} />
              <p className="mt-3 text-sm font-bold text-muted">
                {pick(locale, mainCourse.titleUz, mainCourse.titleRu)} · {format(t.learn.progress, { done: mainCourse.done, total: mainCourse.total })}
              </p>
            </div>
          )}
        </div>
      </section>

      {works.length === 0 && <p className="card mb-6 py-10 text-center text-muted">{tp.noWorks}</p>}

      {featured && (
        <section className="mb-8">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wide text-primary">
                <Star size={16} className="fill-current" />
                {tp.featuredTitle}
              </p>
              <h2 className="truncate text-2xl font-extrabold tracking-tight md:text-3xl">{pick(locale, featured.assignment.titleUz, featured.assignment.titleRu)}</h2>
              <p className="truncate text-sm text-muted">
                {where(featured)} · {pick(locale, featured.assignment.lesson.titleUz, featured.assignment.lesson.titleRu)}
              </p>
            </div>
            <Link href={workHref(featured)} className="btn shrink-0 border border-border bg-surface">
              <Maximize2 size={16} />
              <span className="hidden sm:inline">{tp.openWork}</span>
            </Link>
          </div>
          {/* The real page, alive: it can be clicked and played with, but it stays in its sandbox */}
          <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
            <iframe
              title={pick(locale, featured.assignment.titleUz, featured.assignment.titleRu)}
              sandbox={VIEW_SANDBOX}
              srcDoc={buildPreviewDocument({ html: featured.html, css: featured.css, js: featured.js }, {}, csp)}
              className="block h-[420px] w-full border-0 bg-white md:h-[540px]"
            />
          </div>
        </section>
      )}

      {rest.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-xl font-extrabold">
            {tp.worksAll} <span className="text-muted">· {works.length}</span>
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((work) => (
              <li key={work.assignmentId}>
                <Link
                  href={workHref(work)}
                  className="group block overflow-hidden rounded-2xl border border-border bg-surface transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-lg"
                >
                  <div className="relative aspect-[16/10] overflow-hidden border-b border-border bg-white">
                    <WorkThumb html={work.html} css={work.css} js={work.js} />
                  </div>
                  <div className="flex items-center gap-2 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold group-hover:text-primary">{pick(locale, work.assignment.titleUz, work.assignment.titleRu)}</p>
                      <p className="truncate text-xs text-muted">{where(work)}</p>
                    </div>
                    <ChevronRight size={18} className="shrink-0 text-muted group-hover:text-primary" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(courses.length > 1 || certificates.length > 0) && (
        <div className="mb-8 grid gap-4 md:grid-cols-2">
          {courses.length > 1 && (
            <section className="card">
              <h2 className="mb-4 text-lg font-extrabold">{tp.coursesTitle}</h2>
              <ul className="space-y-4">
                {courses.map((c) => (
                  <li key={c.id}>
                    <p className="mb-2 flex justify-between gap-3 text-sm">
                      <span className="truncate font-bold">{pick(locale, c.titleUz, c.titleRu)}</span>
                      <span className="shrink-0 font-semibold text-muted">{format(t.learn.progress, { done: c.done, total: c.total })}</span>
                    </p>
                    <LessonMosaic size="sm" states={mosaicStates(c)} label={format(t.learn.progress, { done: c.done, total: c.total })} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {certificates.length > 0 && (
            <section className="card">
              <h2 className="mb-4 text-lg font-extrabold">{tp.certificatesTitle}</h2>
              <ul className="space-y-2">
                {certificates.map((c) => (
                  // No link to the certificate check page: it shows the full name
                  <li key={`${c.courseTitleUz}-${c.issuedAt.toISOString()}`} className="flex items-center gap-3 rounded-xl border border-border px-3 py-2.5">
                    <Award size={22} className="shrink-0 text-primary" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{pick(locale, c.courseTitleUz, c.courseTitleRu)}</span>
                      <span className="block text-xs text-muted">
                        {name} ·{" "}
                        {format(tp.certificateIssued, {
                          date: formatDay(tashkentDay(c.issuedAt), locale, { day: "numeric", month: "long", year: "numeric" }),
                        })}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}
