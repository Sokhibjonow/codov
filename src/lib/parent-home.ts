import { prisma } from "./db";
import { addDays, fromDbDate, tashkentToday } from "./format";
import { getStudentCourses } from "./learning";
import { getStudentReport, type StudentReport } from "./progress";

// What a parent sees about a child, in plain words: the week day by day, what they can do to help,
// the works the child made, and the teacher's words. No AI reports or integrity data here.

const DAY = 86_400_000;
const WEEK = 7;
/** Not on the platform for this many days: worth a gentle question at home */
const QUIET_DAYS = 4;
const DUE_SOON_DAYS = 3;
const RECENT_ABSENCE_DAYS = 14;
const PRAISE_DAYS = 7;

const tashkentDay = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(date);

export type WeekDay = { day: string; active: boolean; lessons: number; works: number; today: boolean };

export type ParentTodo =
  | { kind: "returned"; assignmentId: string; titleUz: string; titleRu: string }
  | { kind: "overdue"; assignmentId: string; titleUz: string; titleRu: string }
  | { kind: "dueSoon"; assignmentId: string; titleUz: string; titleRu: string; dueAt: Date }
  | { kind: "absent"; date: string }
  | { kind: "quiet"; days: number }
  | { kind: "praise"; titleUz: string; titleRu: string; score: number; max: number };

/** The last seven days (Tashkent calendar), oldest first, and what the child did in them. */
export async function getChildWeek(childId: string) {
  const today = tashkentToday();
  const days = Array.from({ length: WEEK }, (_, i) => addDays(today, i - (WEEK - 1)));
  const since = new Date(`${days[0]}T00:00:00+05:00`);

  const [lessons, submissions, drafts, attendance, reviewed, user, lastLesson] = await Promise.all([
    prisma.lessonProgress.findMany({ where: { userId: childId, completedAt: { gte: since } }, select: { completedAt: true } }),
    prisma.submission.findMany({ where: { studentId: childId, createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.codeDraft.findMany({ where: { userId: childId, updatedAt: { gte: since } }, select: { updatedAt: true } }),
    prisma.attendanceRecord.findMany({
      where: { studentId: childId, date: { gte: new Date(`${days[0]}T00:00:00Z`) }, status: { in: ["PRESENT", "LATE"] } },
      select: { date: true },
    }),
    prisma.submission.count({ where: { studentId: childId, status: "ACCEPTED", reviewedAt: { gte: since } } }),
    prisma.user.findUnique({
      where: { id: childId },
      select: {
        lastLoginAt: true,
        drafts: { orderBy: { updatedAt: "desc" }, take: 1, select: { updatedAt: true } },
        submissions: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
      },
    }),
    prisma.lessonProgress.findFirst({ where: { userId: childId }, orderBy: { completedAt: "desc" }, select: { completedAt: true } }),
  ]);

  const byDay = new Map(days.map((day) => [day, { lessons: 0, works: 0, active: false }]));
  const mark = (day: string, field?: "lessons" | "works") => {
    const entry = byDay.get(day);
    if (!entry) return;
    entry.active = true;
    if (field) entry[field]++;
  };
  for (const l of lessons) mark(tashkentDay(l.completedAt), "lessons");
  for (const s of submissions) mark(tashkentDay(s.createdAt), "works");
  for (const d of drafts) mark(tashkentDay(d.updatedAt));
  for (const a of attendance) mark(fromDbDate(a.date));

  const activity = [user?.lastLoginAt, user?.drafts[0]?.updatedAt, user?.submissions[0]?.createdAt, lastLesson?.completedAt].filter(
    (d): d is Date => d != null,
  );
  const lastActive = activity.length ? new Date(Math.max(...activity.map((d) => d.getTime()))) : null;

  const week: WeekDay[] = days.map((day) => ({ day, today: day === today, ...byDay.get(day)! }));
  return {
    days: week,
    activeDays: week.filter((d) => d.active).length,
    lessons: lessons.length,
    submitted: submissions.length,
    accepted: reviewed,
    lastActive,
  };
}

export type ChildWeek = Awaited<ReturnType<typeof getChildWeek>>;

/** The child's latest works, one per task: what they built, as the teacher received it. */
export function getChildWorks(childId: string, take = 6) {
  return prisma.submission.findMany({
    where: { studentId: childId, status: { in: ["SUBMITTED", "NEEDS_REVIEW", "ACCEPTED"] } },
    orderBy: { createdAt: "desc" },
    distinct: ["assignmentId"],
    take,
    select: {
      id: true,
      status: true,
      score: true,
      createdAt: true,
      html: true,
      css: true,
      js: true,
      answer: true,
      assignment: { select: { titleUz: true, titleRu: true, maxScore: true, kind: true } },
    },
  });
}

export type ChildWork = Awaited<ReturnType<typeof getChildWorks>>[number];

/** The last few words the teacher wrote about the child's works. */
export function getTeacherWords(childId: string, take = 3) {
  return prisma.submission.findMany({
    where: { studentId: childId, reviewedAt: { not: null }, teacherComment: { not: null }, NOT: { teacherComment: "" } },
    orderBy: { reviewedAt: "desc" },
    distinct: ["assignmentId"],
    take,
    select: { id: true, status: true, teacherComment: true, reviewedAt: true, assignment: { select: { titleUz: true, titleRu: true } } },
  });
}

/** What the parent can do now, most important first; empty when all is well and there is nothing to praise. */
export function parentTodos(report: StudentReport, week: ChildWeek, max = 4): ParentTodo[] {
  const now = Date.now();
  const todos: ParentTodo[] = [];
  const pickTitle = (a: StudentReport["assignments"][number]) => ({ assignmentId: a.id, titleUz: a.titleUz, titleRu: a.titleRu });

  for (const a of report.assignments) if (a.status === "RETURNED") todos.push({ kind: "returned", ...pickTitle(a) });
  for (const a of report.assignments) if (a.overdue) todos.push({ kind: "overdue", ...pickTitle(a) });

  const absent = report.attendance.find((r) => r.status === "ABSENT" && now - new Date(`${r.date}T00:00:00Z`).getTime() < RECENT_ABSENCE_DAYS * DAY);
  if (absent) todos.push({ kind: "absent", date: absent.date });

  if (week.lastActive && report.summary.lessonsTotal > report.summary.lessonsDone) {
    const days = Math.floor((now - week.lastActive.getTime()) / DAY);
    if (days >= QUIET_DAYS) todos.push({ kind: "quiet", days });
  }

  const soon = report.assignments
    .filter((a) => a.dueAt && !a.overdue && (a.status === "NOT_STARTED" || a.status === "IN_PROGRESS") && a.dueAt.getTime() - now < DUE_SOON_DAYS * DAY)
    .sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime());
  for (const a of soon) todos.push({ kind: "dueSoon", ...pickTitle(a), dueAt: a.dueAt! });

  // Good news is worth saying out loud too
  const praise = report.assignments
    .filter((a) => a.status === "ACCEPTED" && a.score !== null && a.score / a.maxScore >= 0.8 && a.updatedAt && now - a.updatedAt.getTime() < PRAISE_DAYS * DAY)
    .sort((a, b) => b.updatedAt!.getTime() - a.updatedAt!.getTime())[0];
  if (praise) todos.push({ kind: "praise", titleUz: praise.titleUz, titleRu: praise.titleRu, score: praise.score!, max: praise.maxScore });

  return todos.slice(0, max);
}

/** Does the child need a hand right now (as opposed to only good news)? */
export const needsHelp = (todos: ParentTodo[]) => todos.some((t) => t.kind === "returned" || t.kind === "overdue" || t.kind === "absent" || t.kind === "quiet");

/** Everything the parent pages show about one child. */
export async function loadChildOverview(childId: string, worksTake: number, wordsTake: number) {
  const [report, courses, week, works, words] = await Promise.all([
    getStudentReport(childId),
    getStudentCourses(childId),
    getChildWeek(childId),
    getChildWorks(childId, worksTake),
    getTeacherWords(childId, wordsTake),
  ]);
  const todos = parentTodos(report, week);
  const s = report.summary;
  const started = s.lessonsDone > 0 || s.accepted + s.inReview + s.returned > 0;
  const state: "good" | "help" | "new" = !started ? "new" : needsHelp(todos) ? "help" : "good";
  // The course in progress, or the last one when everything is done
  const course = courses.find((c) => c.nextLesson) ?? courses.findLast((c) => c.total > 0) ?? null;
  return { report, week, works, words, todos, state, course };
}
