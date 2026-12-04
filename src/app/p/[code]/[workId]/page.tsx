import { BadgeCheck } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/admin/BackLink";
import { PreviewPane } from "@/components/code/PreviewPane";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { prisma } from "@/lib/db";
import { formatDay } from "@/lib/format";
import { pick } from "@/lib/learning";
import { VIEW_SANDBOX } from "@/lib/preview";
import { findOpenPortfolio, publicName } from "@/lib/portfolio";

type Props = { params: Promise<{ code: string; workId: string }> };

const tashkentDay = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(date);

/** The latest accepted version of a task on an open portfolio, unless the student hid it. */
async function load(code: string, assignmentId: string) {
  const portfolio = await findOpenPortfolio(code);
  if (!portfolio || portfolio.hidden.includes(assignmentId) || assignmentId.length > 64) return null;
  const work = await prisma.submission.findFirst({
    where: { studentId: portfolio.userId, assignmentId, status: "ACCEPTED", assignment: { kind: "CODE" } },
    orderBy: { createdAt: "desc" },
    select: {
      html: true,
      css: true,
      js: true,
      reviewedAt: true,
      createdAt: true,
      assignment: {
        select: {
          titleUz: true,
          titleRu: true,
          lesson: { select: { titleUz: true, titleRu: true, module: { select: { course: { select: { titleUz: true, titleRu: true } } } } } },
        },
      },
    },
  });
  return work ? { portfolio, work } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code, workId } = await params;
  const { t, locale } = await getDictionary();
  const found = await load(code, workId);
  const robots = { index: false, follow: false };
  if (!found) return { title: t.portfolio.notFound, robots };
  const title = `${pick(locale, found.work.assignment.titleUz, found.work.assignment.titleRu)} · ${publicName(found.portfolio.user)}`;
  return { title: { absolute: title }, robots, openGraph: { title, siteName: "codov" } };
}

export default async function PortfolioWorkPage({ params }: Props) {
  const { code, workId } = await params;
  const [{ t, locale }, found] = await Promise.all([getDictionary(), load(code, workId)]);
  if (!found) notFound();
  const { portfolio, work } = found;
  const tp = t.portfolio;
  const lesson = work.assignment.lesson;

  return (
    <>
      <BackLink href={`/p/${portfolio.code}`} label={publicName(portfolio.user)} />
      <div className="mb-4">
        <p className="text-sm text-muted">
          {pick(locale, lesson.module.course.titleUz, lesson.module.course.titleRu)} · {pick(locale, lesson.titleUz, lesson.titleRu)}
        </p>
        <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">{pick(locale, work.assignment.titleUz, work.assignment.titleRu)}</h1>
        <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-success">
          <BadgeCheck size={16} />
          {format(tp.acceptedOn, {
            date: formatDay(tashkentDay(work.reviewedAt ?? work.createdAt), locale, { day: "numeric", month: "long", year: "numeric" }),
          })}
        </p>
      </div>
      {/* The page as it works, with its console; no code tab for visitors */}
      <div className="card h-[75vh] min-h-[480px] overflow-hidden p-0">
        <PreviewPane
          t={t}
          code={{ html: work.html, css: work.css, js: work.js }}
          sandbox={VIEW_SANDBOX}
          className="h-full"
        />
      </div>
    </>
  );
}
