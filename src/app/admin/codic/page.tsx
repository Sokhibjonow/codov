import { Award, HelpCircle, Lightbulb, MessageSquareText, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { parsePage } from "@/lib/ai/assistant";
import { geminiConfigured } from "@/lib/ai/gemini";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { daysAgo, formatRelative } from "@/lib/format";
import { pick } from "@/lib/learning-text";
import { fullName } from "@/lib/users";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const PERIODS = [7, 30, 90];
const HOTSPOTS = 15;
const RECENT_QUESTIONS = 40;
const SIGNALS = ["stuck", "error", "slow"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDictionary();
  return { title: t.codicAdmin.title };
}

/** Where a message was written: a task, a lesson, or some other student page */
function placeKey(page: string) {
  const { assignmentId, lessonId } = parsePage(page);
  return assignmentId ? `a:${assignmentId}` : lessonId ? `l:${lessonId}` : "other";
}

type Place = { questions: number; tips: number; signals: Record<(typeof SIGNALS)[number], number>; students: Set<string> };

/** The teacher's view of Codic: what students ask, and the tasks and lessons where they get stuck. */
export default async function CodicPage({ searchParams }: Props) {
  await requireUser("ADMIN");
  const { t, locale } = await getDictionary();
  const tc = t.codicAdmin;
  const raw = Number((await searchParams).days);
  const days = PERIODS.includes(raw) ? raw : 30;
  const since = daysAgo(days);

  const [questions, askers, tips, praise, grouped, chat] = await Promise.all([
    prisma.assistantMessage.count({ where: { role: "STUDENT", kind: "CHAT", createdAt: { gte: since } } }),
    prisma.assistantMessage.groupBy({ by: ["userId"], where: { role: "STUDENT", kind: "CHAT", createdAt: { gte: since } } }),
    prisma.assistantMessage.count({ where: { kind: "NUDGE", createdAt: { gte: since } } }),
    prisma.assistantMessage.count({ where: { kind: "PRAISE", createdAt: { gte: since } } }),
    prisma.assistantMessage.groupBy({
      by: ["page", "kind", "signal", "userId"],
      where: { createdAt: { gte: since }, OR: [{ kind: "NUDGE" }, { kind: "CHAT", role: "STUDENT" }] },
      _count: { _all: true },
    }),
    prisma.assistantMessage.findMany({
      where: { kind: "CHAT", createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      take: RECENT_QUESTIONS * 3,
      select: { id: true, userId: true, role: true, text: true, page: true, createdAt: true, user: { select: { firstName: true, lastName: true } } },
    }),
  ]);

  // Questions and tips per task or lesson
  const places = new Map<string, Place>();
  for (const row of grouped) {
    const key = placeKey(row.page);
    const place = places.get(key) ?? { questions: 0, tips: 0, signals: { stuck: 0, error: 0, slow: 0 }, students: new Set<string>() };
    if (row.kind === "CHAT") place.questions += row._count._all;
    else {
      place.tips += row._count._all;
      if (row.signal === "stuck" || row.signal === "error" || row.signal === "slow") place.signals[row.signal] += row._count._all;
    }
    place.students.add(row.userId);
    places.set(key, place);
  }

  // Each question with the answer that followed it (the helper saves both one after the other)
  const byUser = new Map<string, typeof chat>();
  for (const message of [...chat].reverse()) byUser.set(message.userId, [...(byUser.get(message.userId) ?? []), message]);
  const recent = chat
    .filter((m) => m.role === "STUDENT")
    .slice(0, RECENT_QUESTIONS)
    .map((question) => {
      const list = byUser.get(question.userId)!;
      const next = list[list.indexOf(question) + 1];
      return { question, answer: next?.role === "ASSISTANT" ? next : null };
    });

  // Titles of the tasks and lessons on this page
  const keys = new Set([...places.keys(), ...recent.map((r) => placeKey(r.question.page))]);
  const assignmentIds = [...keys].filter((k) => k.startsWith("a:")).map((k) => k.slice(2));
  const lessonIds = [...keys].filter((k) => k.startsWith("l:")).map((k) => k.slice(2));
  const [assignments, lessons] = await Promise.all([
    prisma.assignment.findMany({
      where: { id: { in: assignmentIds } },
      select: { id: true, titleUz: true, titleRu: true, lesson: { select: { titleUz: true, titleRu: true, module: { select: { course: { select: { titleUz: true, titleRu: true } } } } } } },
    }),
    prisma.lesson.findMany({
      where: { id: { in: lessonIds } },
      select: { id: true, titleUz: true, titleRu: true, module: { select: { course: { select: { titleUz: true, titleRu: true } } } } },
    }),
  ]);
  const titles = new Map<string, { kind: string; title: string; context: string; href?: string }>();
  for (const a of assignments) {
    titles.set(`a:${a.id}`, {
      kind: tc.task,
      title: pick(locale, a.titleUz, a.titleRu),
      context: `${pick(locale, a.lesson.module.course.titleUz, a.lesson.module.course.titleRu)} › ${pick(locale, a.lesson.titleUz, a.lesson.titleRu)}`,
      href: `/admin/submissions?assignment=${a.id}`,
    });
  }
  for (const l of lessons) {
    titles.set(`l:${l.id}`, { kind: tc.lesson, title: pick(locale, l.titleUz, l.titleRu), context: pick(locale, l.module.course.titleUz, l.module.course.titleRu) });
  }
  const describe = (key: string) => titles.get(key) ?? { kind: "", title: tc.otherPages, context: "" };

  const hotspots = [...places.entries()]
    .filter(([key]) => key !== "other")
    .sort(([, a], [, b]) => b.tips + b.questions - (a.tips + a.questions) || b.students.size - a.students.size)
    .slice(0, HOTSPOTS);

  const tiles = [
    { label: tc.questions, value: questions, icon: MessageSquareText },
    { label: tc.askers, value: askers.length, icon: UsersRound },
    { label: tc.tips, value: tips, icon: Lightbulb },
    { label: tc.praise, value: praise, icon: Award },
  ];

  return (
    <>
      <PageHeader title={tc.title} subtitle={tc.subtitle} />

      {!geminiConfigured() && <p className="mb-5 rounded-xl bg-accent/15 px-4 py-3 text-sm font-semibold text-warning-strong">{tc.off}</p>}

      <div className="mb-5 flex flex-wrap gap-2">
        {PERIODS.map((d) => (
          <Link
            key={d}
            href={`/admin/codic?days=${d}`}
            className={`rounded-full border px-3 py-1.5 text-sm font-bold transition ${
              d === days ? "border-primary bg-primary text-on-color" : "border-border bg-surface hover:border-primary"
            }`}
          >
            {format(tc.days, { days: d })}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {tiles.map(({ label, value, icon: Icon }) => (
          <div key={label} className="card">
            <Icon size={20} className="text-primary" />
            <p className="mt-2 text-2xl font-extrabold tabular-nums">{value}</p>
            <p className="text-sm font-semibold text-muted">{label}</p>
          </div>
        ))}
      </div>

      <section className="card mt-5">
        <h2 className="font-extrabold">{tc.hotspots}</h2>
        <p className="mb-4 mt-1 text-sm text-muted">{tc.hotspotsHint}</p>
        {hotspots.length === 0 ? (
          <p className="text-sm text-muted">{tc.hotspotsEmpty}</p>
        ) : (
          <div className="-mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[40rem] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs font-bold uppercase tracking-wide text-muted">
                  <th className="py-2 pr-3">{tc.place}</th>
                  <th className="px-3 py-2 text-right">{tc.colQuestions}</th>
                  <th className="px-3 py-2 text-right">{tc.colTips}</th>
                  <th className="py-2 pl-3 text-right">{tc.colStudents}</th>
                </tr>
              </thead>
              <tbody>
                {hotspots.map(([key, place]) => {
                  const info = describe(key);
                  const reasons = SIGNALS.filter((s) => place.signals[s] > 0);
                  return (
                    <tr key={key} className="border-b border-border last:border-0">
                      <td className="py-3 pr-3">
                        <p className="text-xs font-bold text-muted">
                          {info.kind} · {info.context}
                        </p>
                        {info.href ? (
                          <Link href={info.href} className="font-bold hover:text-primary">
                            {info.title}
                          </Link>
                        ) : (
                          <p className="font-bold">{info.title}</p>
                        )}
                        {reasons.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {reasons.map((s) => (
                              <span key={s} className="rounded-md bg-accent/15 px-1.5 py-0.5 text-[11px] font-bold text-warning-strong">
                                {tc.signals[s]}: {place.signals[s]}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-bold tabular-nums">{place.questions || "—"}</td>
                      <td className="px-3 py-3 text-right font-bold tabular-nums">{place.tips || "—"}</td>
                      <td className="py-3 pl-3 text-right font-bold tabular-nums">{place.students.size}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card mt-5">
        <h2 className="mb-4 font-extrabold">{tc.recent}</h2>
        {recent.length === 0 ? (
          <p className="text-sm text-muted">{tc.recentEmpty}</p>
        ) : (
          <ul className="divide-y divide-border">
            {recent.map(({ question, answer }) => {
              const info = describe(placeKey(question.page));
              return (
                <li key={question.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs text-muted">
                    <Link href={`/admin/students/${question.userId}`} className="font-bold text-foreground hover:text-primary">
                      {fullName(question.user)}
                    </Link>
                    <span>·</span>
                    <span className="min-w-0 truncate">{info.title}</span>
                    <span>·</span>
                    <time dateTime={question.createdAt.toISOString()}>{formatRelative(question.createdAt.toISOString(), locale)}</time>
                  </div>
                  <p className="mt-1 flex items-start gap-2 font-semibold">
                    <HelpCircle size={16} className="mt-0.5 shrink-0 text-primary" />
                    <span className="min-w-0 whitespace-pre-wrap break-words">{question.text}</span>
                  </p>
                  <details className="ml-6 mt-1">
                    <summary className="cursor-pointer text-xs font-bold text-primary">{tc.answer}</summary>
                    <p className="mt-1 whitespace-pre-wrap break-words rounded-lg bg-background px-3 py-2 text-sm">{answer?.text ?? tc.noAnswer}</p>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
