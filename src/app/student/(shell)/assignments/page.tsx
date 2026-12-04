import { CalendarClock, ChevronRight } from "lucide-react";
import Link from "next/link";
import { AssignmentStatusBadge } from "@/components/learn/AssignmentStatusBadge";
import { PageHeader } from "@/components/PageHeader";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { formatDateTime, isPast } from "@/lib/format";
import { pick } from "@/lib/learning";
import { getStudentTasks, TASK_TABS, type StudentTask, type TaskTab } from "@/lib/student-tasks";

export default async function StudentAssignmentsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser("STUDENT");
  const { t, locale } = await getDictionary();
  const [tasks, { tab: asked }] = await Promise.all([getStudentTasks(user.id), searchParams]);

  const count = (tab: TaskTab) => tasks.filter((task) => task.tab === tab).length;
  // Returned work needs fixing first, so it opens by default when there is any
  const tab: TaskTab = TASK_TABS.includes(asked as TaskTab) ? (asked as TaskTab) : count("returned") > 0 ? "returned" : "todo";
  const label = (key: TaskTab) => (key === "returned" ? t.assignments.sections.returned : t.assignments.sections[key]);

  // Course order, so the tasks of one lesson stay together; each shows its own deadline
  const shown = tasks.filter((task) => task.tab === tab);

  // Grouped by lesson, so a long list reads as a few short ones
  const byLesson = new Map<string, { key: string; course: string; lesson: string; items: StudentTask[] }>();
  for (const task of shown) {
    const group = byLesson.get(task.lesson.id);
    if (group) group.items.push(task);
    else
      byLesson.set(task.lesson.id, {
        key: task.lesson.id,
        course: pick(locale, task.course.titleUz, task.course.titleRu),
        lesson: pick(locale, task.lesson.titleUz, task.lesson.titleRu),
        items: [task],
      });
  }
  const groups = [...byLesson.values()];

  return (
    <>
      <PageHeader title={t.nav.assignments} />

      {tasks.length === 0 ? (
        <p className="card py-10 text-center text-muted">{t.assignments.empty}</p>
      ) : (
        <>
          <nav className="mb-5" aria-label={t.nav.assignments}>
            <ul className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              {TASK_TABS.map((key) => {
                const n = count(key);
                const active = key === tab;
                return (
                  <li key={key}>
                    <Link
                      href={`/student/assignments?tab=${key}`}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center justify-between gap-2 rounded-full border px-4 py-2 text-sm font-bold transition-colors ${
                        active ? "border-foreground bg-foreground text-background" : "border-border bg-surface text-muted hover:text-foreground"
                      }`}
                    >
                      {label(key)}
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${
                          key === "returned" && n > 0 ? "bg-danger text-on-color" : active ? "bg-background/20" : "bg-background"
                        }`}
                      >
                        {n}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {groups.length === 0 ? (
            <p className="card py-10 text-center text-muted">{tab === "todo" ? t.assignments.emptyTodo : t.assignments.emptyTab[tab]}</p>
          ) : (
            <div className="space-y-4">
              {groups.map((group) => (
                <section key={group.key} className="card overflow-hidden p-0">
                  <header className="border-b border-border px-4 py-3">
                    <p className="text-xs font-extrabold uppercase tracking-wide text-primary">{group.course}</p>
                    <h2 className="truncate font-extrabold">{group.lesson}</h2>
                  </header>
                  <ul className="divide-y divide-border">
                    {group.items.map((item) => {
                      const overdue = tab === "todo" && item.dueAt !== null && isPast(item.dueAt);
                      return (
                        <li key={item.id}>
                          <Link href={`/student/assignments/${item.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-background">
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-bold">{pick(locale, item.titleUz, item.titleRu)}</p>
                              {item.dueAt && (tab === "todo" || tab === "returned") && (
                                <p className={`mt-0.5 flex items-center gap-1 text-xs font-semibold ${overdue ? "text-danger" : "text-muted"}`}>
                                  <CalendarClock size={14} />
                                  {overdue ? t.assignments.overdue : format(t.assignments.due, { date: formatDateTime(item.dueAt, locale) })}
                                </p>
                              )}
                            </div>
                            {item.score != null ? (
                              <span className="shrink-0 text-sm font-extrabold text-success">
                                {format(t.submissions.scoreOf, { score: item.score, max: item.maxScore })}
                              </span>
                            ) : (
                              item.status !== "NOT_STARTED" && <AssignmentStatusBadge status={item.status} t={t} />
                            )}
                            <ChevronRight size={18} className="shrink-0 text-muted" />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
