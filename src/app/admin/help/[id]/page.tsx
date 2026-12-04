import { ArrowRight, CheckCircle2, Clock, GraduationCap, LifeBuoy, MessageCircle, MessageCircleReply } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/admin/BackLink";
import { Avatar } from "@/components/Avatar";
import { HelpAnswerForm } from "@/components/help/HelpAnswerForm";
import { Markdown } from "@/components/markdown/Markdown";
import { AutotestsCard } from "@/components/review/AutotestsCard";
import { SubmissionViewer } from "@/components/review/SubmissionViewer";
import { Badge } from "@/components/ui/Badge";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { parseRules } from "@/lib/autotests";
import { ensureDirectChat } from "@/lib/chat/data";
import { prisma } from "@/lib/db";
import { formatDateTime, formatRelative } from "@/lib/format";
import { answerHelp, resolveHelp } from "@/lib/help-actions";
import { pick } from "@/lib/learning";
import { fullName } from "@/lib/users";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDictionary();
  return { title: t.help.inboxTitle };
}

/** Reads the work saved with the question: code files or a written answer. */
function readCode(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const str = (x: unknown) => (typeof x === "string" ? x : "");
  if ("answer" in v) return { kind: "text" as const, answer: str(v.answer) };
  return { kind: "code" as const, files: { html: str(v.html), css: str(v.css), js: str(v.js) } };
}

export default async function HelpQuestionPage({ params }: Props) {
  const admin = await requireUser("ADMIN");
  const { id } = await params;
  const { t, locale } = await getDictionary();
  const h = t.help;

  const help = await prisma.helpRequest.findUnique({
    where: { id },
    select: {
      id: true,
      topic: true,
      message: true,
      code: true,
      testsPassed: true,
      testsTotal: true,
      status: true,
      answer: true,
      answeredAt: true,
      answeredById: true,
      createdAt: true,
      studentId: true,
      answeredBy: { select: { firstName: true } },
      student: { select: { firstName: true, lastName: true, groupMemberships: { select: { group: { select: { name: true } } } } } },
      assignment: {
        select: {
          titleUz: true,
          titleRu: true,
          descriptionUz: true,
          descriptionRu: true,
          tests: true,
          solutionHtml: true,
          solutionCss: true,
          solutionJs: true,
          lesson: { select: { titleUz: true, titleRu: true } },
        },
      },
    },
  });
  if (!help) notFound();

  const [chatId, openLeft, following, oldest] = await Promise.all([
    ensureDirectChat(admin.id, help.studentId),
    prisma.helpRequest.count({ where: { status: "OPEN", id: { not: help.id } } }),
    prisma.helpRequest.findFirst({
      where: { status: "OPEN", id: { not: help.id }, createdAt: { gt: help.createdAt } },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    }),
    prisma.helpRequest.findFirst({ where: { status: "OPEN", id: { not: help.id } }, orderBy: { createdAt: "asc" }, select: { id: true } }),
  ]);
  const next = following ?? oldest;

  const name = fullName(help.student);
  const task = help.assignment;
  const work = readCode(help.code);
  const rules = task ? parseRules(task.tests) : [];
  const description = task ? pick(locale, task.descriptionUz, task.descriptionRu) : "";
  const taskView = description.trim() ? <Markdown content={description} resultLabel={t.lessons.result} hiddenCodeNote={t.lessons.codeHidden} /> : null;

  return (
    <>
      <BackLink href="/admin/help" label={h.inboxTitle} />

      {(help.status === "OPEN" || next) && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-2.5">
          <LifeBuoy size={18} className="shrink-0 text-warning-strong" />
          <span className="flex-1 text-sm font-bold text-muted">{openLeft > 0 ? format(h.helpLeft, { n: openLeft }) : h.helpLast}</span>
          {next && (
            <Link href={`/admin/help/${next.id}`} className="btn border border-border bg-surface px-3 py-1.5 text-sm">
              {h.nextHelp}
              <ArrowRight size={16} />
            </Link>
          )}
        </div>
      )}

      {/* The question itself, in the student's words */}
      <section className="card mb-4">
        <div className="flex flex-wrap items-start gap-4">
          <Avatar name={name} size={48} />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted">
              <span className="font-bold text-foreground">{name}</span>
              {help.student.groupMemberships.length > 0 && ` · ${help.student.groupMemberships.map((m) => m.group.name).join(", ")}`}
            </p>
            <h1 className="mt-0.5 text-xl font-extrabold md:text-2xl">{task ? pick(locale, task.titleUz, task.titleRu) : h.general}</h1>
            {task && <p className="text-sm text-muted">{pick(locale, task.lesson.titleUz, task.lesson.titleRu)}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
              <Badge tone="accent">{h.topics[help.topic]}</Badge>
              {help.testsTotal ? (
                <Badge tone={help.testsPassed === help.testsTotal ? "success" : "danger"}>
                  {format(h.tests, { passed: help.testsPassed ?? 0, total: help.testsTotal })}
                </Badge>
              ) : null}
              <Badge tone={help.status === "OPEN" ? "danger" : "success"}>{h[`status${help.status}`]}</Badge>
              <span className="flex items-center gap-1 text-muted">
                <Clock size={12} />
                {formatDateTime(help.createdAt, locale)} · {formatRelative(help.createdAt.toISOString(), locale)}
              </span>
            </div>
            <blockquote className="mt-3 whitespace-pre-wrap rounded-xl bg-background px-4 py-3 text-lg leading-relaxed">
              {help.message || <span className="text-base text-muted">{h.noMessage}</span>}
            </blockquote>
          </div>
        </div>
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-2">
          {work && <h2 className="text-sm font-extrabold uppercase tracking-wide text-muted">{h.codeAtAsk}</h2>}
          {work?.kind === "code" ? (
            <SubmissionViewer
              t={t}
              code={work.files}
              task={taskView}
              solution={{ html: task?.solutionHtml ?? "", css: task?.solutionCss ?? "", js: task?.solutionJs ?? "" }}
            />
          ) : work?.kind === "text" ? (
            <section className="card">
              <h2 className="mb-3 text-lg font-extrabold">{h.studentAnswer}</h2>
              <div className="whitespace-pre-wrap break-words rounded-xl bg-background p-4 leading-relaxed">{work.answer || "—"}</div>
              {taskView && (
                <details className="mt-4">
                  <summary className="cursor-pointer font-extrabold">{t.textAnswer.task}</summary>
                  <div className="mt-3">{taskView}</div>
                </details>
              )}
            </section>
          ) : null}
        </div>

        <div className="space-y-4">
          <section className="card">
            <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold">
              <MessageCircleReply size={20} className="text-primary" />
              {help.status === "ANSWERED" ? h.answerTitle : h.replyTitle}
            </h2>
            {help.status === "RESOLVED" ? (
              <p className="flex items-center gap-2 font-semibold text-success">
                <CheckCircle2 size={18} />
                {help.answeredById ? h.resolvedByTeacher : h.resolvedByStudent}
              </p>
            ) : (
              <>
                {help.status === "ANSWERED" && help.answeredAt && (
                  <p className="mb-3 text-xs text-muted">
                    {help.answeredBy?.firstName} · {formatDateTime(help.answeredAt, locale)}
                  </p>
                )}
                <HelpAnswerForm
                  t={t}
                  action={answerHelp.bind(null, help.id)}
                  resolve={help.status === "OPEN" ? resolveHelp.bind(null, help.id) : null}
                  initialAnswer={help.answer}
                />
              </>
            )}
            <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
              <Link href={`/admin/chat?c=${chatId}`} className="btn btn-ghost px-3 py-1.5 text-sm">
                <MessageCircle size={16} />
                {h.openChat}
              </Link>
              <Link href={`/admin/students/${help.studentId}`} className="btn btn-ghost px-3 py-1.5 text-sm">
                <GraduationCap size={16} />
                {h.openStudent}
              </Link>
            </div>
          </section>

          {work?.kind === "code" && rules.length > 0 && <AutotestsCard t={t} locale={locale} rules={rules} code={work.files} stored={null} />}
        </div>
      </div>
    </>
  );
}
