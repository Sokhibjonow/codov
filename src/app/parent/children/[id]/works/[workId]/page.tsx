import { MessageSquareText } from "lucide-react";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/admin/BackLink";
import { WorkViewer } from "@/components/parent/WorkViewer";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { pick } from "@/lib/learning";

type Props = { params: Promise<{ id: string; workId: string }> };

/** One work of the child, full size: the page they built and its code. */
export default async function ParentWorkPage({ params }: Props) {
  const user = await requireUser("PARENT");
  const { id, workId } = await params;
  const { t, locale } = await getDictionary();
  const tp = t.parent;

  // Only a work of the parent's own child, and only one the teacher has received
  const work = await prisma.submission.findFirst({
    where: {
      id: workId,
      studentId: id,
      status: { in: ["SUBMITTED", "NEEDS_REVIEW", "ACCEPTED"] },
      student: { isActive: true, parents: { some: { parentId: user.id } } },
    },
    select: {
      status: true,
      score: true,
      createdAt: true,
      teacherComment: true,
      html: true,
      css: true,
      js: true,
      answer: true,
      student: { select: { firstName: true } },
      assignment: { select: { titleUz: true, titleRu: true, maxScore: true, kind: true, lesson: { select: { titleUz: true, titleRu: true } } } },
    },
  });
  if (!work) notFound();

  const accepted = work.status === "ACCEPTED";
  return (
    <>
      <BackLink href={`/parent/children/${id}`} label={work.student.firstName} />
      <div className="mb-4">
        <p className="text-sm text-muted">{pick(locale, work.assignment.lesson.titleUz, work.assignment.lesson.titleRu)}</p>
        <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">{pick(locale, work.assignment.titleUz, work.assignment.titleRu)}</h1>
        <p className="mt-1 flex flex-wrap gap-x-3 text-sm">
          <span className={`font-bold ${accepted ? "text-success" : "text-muted"}`}>
            {accepted ? format(tp.workAccepted, { score: work.score ?? "—", max: work.assignment.maxScore }) : tp.workInReview}
          </span>
          <span className="text-muted">{format(tp.workSubmitted, { date: formatDateTime(work.createdAt, locale) })}</span>
        </p>
      </div>

      {accepted && work.teacherComment && (
        <div className="card mb-4 flex gap-3">
          <MessageSquareText size={20} className="mt-0.5 shrink-0 text-primary" />
          <p className="min-w-0 whitespace-pre-wrap break-words">
            <span className="block text-xs font-bold text-muted">{tp.teacherTitle}</span>
            {work.teacherComment}
          </p>
        </div>
      )}

      {work.assignment.kind === "TEXT" ? (
        <section className="card">
          <h2 className="mb-3 text-lg font-extrabold">{tp.workText}</h2>
          <div className="whitespace-pre-wrap break-words rounded-xl bg-background p-4 leading-relaxed">{work.answer || "—"}</div>
        </section>
      ) : (
        <WorkViewer t={t} code={{ html: work.html, css: work.css, js: work.js }} />
      )}
    </>
  );
}
