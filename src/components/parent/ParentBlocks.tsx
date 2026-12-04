import { AlarmClock, CalendarX, ChevronRight, ClipboardList, Hourglass, MessageSquareText, PartyPopper, RotateCcw, Smile, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/Avatar";
import { LessonMosaic, mosaicStates } from "@/components/learn/LessonMosaic";
import { format, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { formatDateTime, formatDay, formatRelative } from "@/lib/format";
import { pick } from "@/lib/learning-text";
import type { ChildWeek, ChildWork, ParentTodo } from "@/lib/parent-home";
import type { StudentReport } from "@/lib/progress";
import { buildPreviewDocument } from "@/lib/preview";

const WEEKDAYS = { uz: ["Ya", "Du", "Se", "Ch", "Pa", "Ju", "Sh"], ru: ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"] } as const;

/** Seven days as squares of the logo: filled on the days the child studied. */
export function WeekCard({ t, locale, week }: { t: Dictionary; locale: Locale; week: ChildWeek }) {
  const tp = t.parent;
  const numbers = [
    { value: week.activeDays, label: tp.weekDays },
    { value: week.lessons, label: tp.weekLessons },
    { value: week.submitted, label: tp.weekWorks },
  ];
  return (
    <section className="card">
      <h2 className="text-lg font-extrabold">{tp.weekTitle}</h2>
      <p className="mb-4 text-xs text-muted">{tp.weekHint}</p>
      <ol className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {week.days.map((d) => {
          const weekday = WEEKDAYS[locale][new Date(`${d.day}T00:00:00Z`).getUTCDay()];
          return (
            <li key={d.day} className="flex flex-col items-center gap-1.5" title={formatDay(d.day, locale)}>
              <span
                className={`aspect-square w-full max-w-11 rounded-lg transition-colors ${d.active ? "bg-brand" : "border-2 border-dashed border-border"} ${
                  d.today ? "ring-2 ring-primary ring-offset-2 ring-offset-surface" : ""
                }`}
              />
              <span className={`text-xs font-bold ${d.today ? "text-primary" : "text-muted"}`}>{weekday}</span>
            </li>
          );
        })}
      </ol>
      <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-3">
        {numbers.map(({ value, label }) => (
          <div key={label}>
            <dt className="sr-only">{label}</dt>
            <dd className="text-2xl font-extrabold leading-none">{value}</dd>
            <p className="mt-1 text-xs font-semibold leading-tight text-muted">{label}</p>
          </div>
        ))}
      </dl>
    </section>
  );
}

const TODO_LOOK: Record<ParentTodo["kind"], { icon: LucideIcon; tone: string }> = {
  returned: { icon: RotateCcw, tone: "bg-danger-soft text-danger" },
  overdue: { icon: AlarmClock, tone: "bg-danger-soft text-danger" },
  absent: { icon: CalendarX, tone: "bg-danger-soft text-danger" },
  quiet: { icon: Hourglass, tone: "bg-warning/15 text-warning-strong" },
  dueSoon: { icon: ClipboardList, tone: "bg-primary-soft text-primary" },
  praise: { icon: PartyPopper, tone: "bg-success/10 text-success" },
};

function todoText(t: Dictionary, locale: Locale, todo: ParentTodo) {
  const tt = t.parent.todo;
  switch (todo.kind) {
    case "returned":
      return format(tt.returned, { title: pick(locale, todo.titleUz, todo.titleRu) });
    case "overdue":
      return format(tt.overdue, { title: pick(locale, todo.titleUz, todo.titleRu) });
    case "dueSoon":
      return format(tt.dueSoon, { title: pick(locale, todo.titleUz, todo.titleRu), date: formatDateTime(todo.dueAt, locale) });
    case "absent":
      return format(tt.absent, { date: formatDay(todo.date, locale, { day: "numeric", month: "long" }) });
    case "quiet":
      return format(tt.quiet, { days: todo.days });
    case "praise":
      return format(tt.praise, { title: pick(locale, todo.titleUz, todo.titleRu), score: todo.score, max: todo.max });
  }
}

/** Plain, doable suggestions for the parent — or a calm "nothing to do". */
export function TodoCard({ t, locale, todos }: { t: Dictionary; locale: Locale; todos: ParentTodo[] }) {
  return (
    <section className="card">
      <h2 className="mb-3 text-lg font-extrabold">{t.parent.todoTitle}</h2>
      <ul className="space-y-2">
        {todos.length === 0 ? (
          <li className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-success/10 text-success">
              <Smile size={18} />
            </span>
            <p className="pt-1.5 font-semibold">{t.parent.todo.allGood}</p>
          </li>
        ) : (
          todos.map((todo, i) => {
            const { icon: Icon, tone } = TODO_LOOK[todo.kind];
            return (
              <li key={i} className="flex items-start gap-3">
                <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${tone}`}>
                  <Icon size={18} />
                </span>
                <p className="pt-1.5 font-semibold leading-snug">{todoText(t, locale, todo)}</p>
              </li>
            );
          })
        )}
      </ul>
    </section>
  );
}

/** A live, shrunken copy of the page the child built (scripts run in a sandbox, nothing can be clicked). */
function WorkThumb({ work }: { work: ChildWork }) {
  if (work.assignment.kind === "TEXT")
    return <p className="line-clamp-6 h-full whitespace-pre-wrap p-3 text-xs leading-relaxed text-muted">{work.answer}</p>;
  return (
    <iframe
      title=""
      aria-hidden="true"
      tabIndex={-1}
      loading="lazy"
      sandbox="allow-scripts"
      srcDoc={buildPreviewDocument({ html: work.html, css: work.css, js: work.js })}
      className="pointer-events-none h-[250%] w-[250%] origin-top-left scale-[0.4] border-0 bg-white"
    />
  );
}

export function WorksCard({
  t,
  locale,
  works,
  childId,
  moreHref,
}: {
  t: Dictionary;
  locale: Locale;
  works: ChildWork[];
  childId: string;
  moreHref?: string;
}) {
  const tp = t.parent;
  return (
    <section className="card">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold">{tp.worksTitle}</h2>
        {moreHref && works.length > 0 && (
          <Link href={moreHref} className="flex shrink-0 items-center gap-1 text-sm font-bold text-primary hover:underline">
            {tp.open}
            <ChevronRight size={16} />
          </Link>
        )}
      </div>
      {works.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">{tp.worksEmpty}</p>
      ) : (
        <>
          <p className="mb-3 text-xs text-muted">{tp.worksHint}</p>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {works.map((work) => (
              <li key={work.id}>
                <Link
                  href={`/parent/children/${childId}/works/${work.id}`}
                  className="group block overflow-hidden rounded-xl border border-border bg-background transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-lg"
                >
                  <div className="relative aspect-[16/10] overflow-hidden border-b border-border bg-white">
                    <WorkThumb work={work} />
                  </div>
                  <div className="px-3 py-2.5">
                    <p className="truncate font-bold group-hover:text-primary">{pick(locale, work.assignment.titleUz, work.assignment.titleRu)}</p>
                    <p className={`text-xs font-semibold ${work.status === "ACCEPTED" ? "text-success" : "text-muted"}`}>
                      {work.status === "ACCEPTED"
                        ? format(tp.workAccepted, { score: work.score ?? "—", max: work.assignment.maxScore })
                        : tp.workInReview}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

type TeacherWord = { id: string; status: string; teacherComment: string | null; reviewedAt: Date | null; assignment: { titleUz: string; titleRu: string } };

export function TeacherWordsCard({ t, locale, words }: { t: Dictionary; locale: Locale; words: TeacherWord[] }) {
  return (
    <section className="card">
      <h2 className="mb-3 text-lg font-extrabold">{t.parent.teacherTitle}</h2>
      {words.length === 0 ? (
        <p className="py-2 text-sm text-muted">{t.parent.teacherEmpty}</p>
      ) : (
        <ul className="space-y-3">
          {words.map((w) => (
            <li key={w.id} className="flex gap-3">
              <MessageSquareText size={18} className="mt-0.5 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="whitespace-pre-wrap break-words">{w.teacherComment}</p>
                <p className="mt-0.5 text-xs text-muted">
                  «{pick(locale, w.assignment.titleUz, w.assignment.titleRu)}»{w.reviewedAt && ` · ${formatRelative(w.reviewedAt.toISOString(), locale)}`}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type MosaicCourse = Parameters<typeof mosaicStates>[0] & { titleUz: string; titleRu: string; done: number; total: number };

/** The child in one look: a plain sentence, what they study now, and the course as logo pieces. */
export function ChildHero({
  t,
  locale,
  firstName,
  name,
  groups,
  state,
  course,
  lastActive,
  actions,
  greeting,
}: {
  t: Dictionary;
  locale: Locale;
  firstName: string;
  name: string;
  groups: string;
  state: "good" | "help" | "new";
  course: MosaicCourse | null;
  lastActive: Date | null;
  actions?: ReactNode;
  /** The parent's greeting above the child (home page with one child) */
  greeting?: string;
}) {
  const tp = t.parent;
  const sentence = format(state === "help" ? tp.needsSupport : state === "new" ? tp.notStarted : tp.doingWell, { name: firstName });
  const progress = course ? format(t.learn.progress, { done: course.done, total: course.total }) : "";
  return (
    <section className="student-hero relative mb-5 overflow-hidden rounded-3xl border border-border p-5 sm:p-7 md:p-8">
      <div className="relative grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-10">
        <div className="min-w-0">
          {greeting && (
            <>
              <p className="font-semibold text-muted">{tp.subtitle}</p>
              <h1 className="mt-1 text-3xl font-extrabold tracking-tight md:text-4xl">{greeting}</h1>
            </>
          )}
          <div className={`flex items-center gap-3 ${greeting ? "mt-6" : ""}`}>
            <Avatar name={name} size={greeting ? 44 : 56} />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-muted">
                {name}
                {groups && ` · ${groups}`}
              </p>
              {greeting ? (
                <p className={`text-xl font-extrabold leading-snug md:text-2xl ${state === "help" ? "text-warning-strong" : ""}`}>{sentence}</p>
              ) : (
                <h1 className={`text-2xl font-extrabold leading-snug tracking-tight md:text-3xl ${state === "help" ? "text-warning-strong" : ""}`}>{sentence}</h1>
              )}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            {course && (
              <span className="rounded-full bg-surface/80 px-3 py-1 font-semibold">
                {format(tp.nowLearning, { course: pick(locale, course.titleUz, course.titleRu) })}
              </span>
            )}
            {lastActive && (
              <span className="rounded-full bg-surface/80 px-3 py-1 font-semibold text-muted">
                {format(tp.lastSeen, { time: formatRelative(lastActive.toISOString(), locale) })}
              </span>
            )}
          </div>
          {actions && <div className="mt-5 flex flex-wrap gap-2">{actions}</div>}
        </div>
        {course && course.total > 0 && (
          <LessonMosaic states={mosaicStates(course)} label={progress} className="justify-self-start lg:justify-self-end" />
        )}
      </div>
    </section>
  );
}

/** Four plain numbers for the parent. */
export function StatsCard({ t, summary }: { t: Dictionary; summary: StudentReport["summary"] }) {
  const tp = t.parent;
  const items = [
    { label: tp.statLessons, value: summary.lessonsTotal ? `${summary.lessonsDone} / ${summary.lessonsTotal}` : "—" },
    { label: t.progress.averageScore, value: summary.averageScore !== null ? `${summary.averageScore}%` : "—" },
    { label: t.progress.attendance, value: summary.attendanceRate !== null ? `${summary.attendanceRate}%` : "—" },
    { label: tp.statAccepted, value: String(summary.accepted) },
  ];
  return (
    <section className="card grid grid-cols-2 gap-x-3 gap-y-4">
      {items.map(({ label, value }) => (
        <div key={label}>
          <p className="text-2xl font-extrabold leading-none">{value}</p>
          <p className="mt-1 text-xs font-semibold text-muted">{label}</p>
        </div>
      ))}
    </section>
  );
}

