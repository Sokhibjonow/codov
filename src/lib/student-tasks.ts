import { prisma } from "./db";
import { assignmentProgress, studentOpenAssignmentWhere, type AssignmentProgress } from "./learning";

// The student's tasks for the dashboard and the «Topshiriqlar» page, and the teacher's latest replies.

export type TaskTab = "todo" | "returned" | "review" | "done";
export const TASK_TABS: TaskTab[] = ["todo", "returned", "review", "done"];

export const tabOf: Record<AssignmentProgress, TaskTab> = {
  NOT_STARTED: "todo",
  IN_PROGRESS: "todo",
  RETURNED: "returned",
  SUBMITTED: "review",
  NEEDS_REVIEW: "review",
  ACCEPTED: "done",
};

/** Tasks of the lessons open to the student, in course order, with their state and the group deadline. */
export async function getStudentTasks(userId: string) {
  const assignments = await prisma.assignment.findMany({
    where: await studentOpenAssignmentWhere(userId),
    orderBy: [
      { lesson: { module: { course: { order: "asc" } } } },
      // courses with the same order must not interleave
      { lesson: { module: { course: { createdAt: "asc" } } } },
      { lesson: { module: { order: "asc" } } },
      { lesson: { module: { createdAt: "asc" } } },
      { lesson: { order: "asc" } },
      { lesson: { createdAt: "asc" } },
      { order: "asc" },
    ],
    select: {
      id: true,
      titleUz: true,
      titleRu: true,
      maxScore: true,
      lesson: {
        select: { id: true, titleUz: true, titleRu: true, module: { select: { course: { select: { id: true, titleUz: true, titleRu: true } } } } },
      },
      deadlines: {
        where: { group: { members: { some: { userId } } } },
        orderBy: { dueAt: "asc" },
        take: 1,
        select: { dueAt: true },
      },
      drafts: { where: { userId }, select: { updatedAt: true } },
      submissions: { where: { studentId: userId }, orderBy: { attempt: "desc" }, take: 1, select: { status: true, score: true } },
    },
  });

  return assignments.map(({ deadlines, drafts, submissions, lesson, ...a }) => {
    const status = assignmentProgress({ drafts, submissions });
    return {
      ...a,
      lesson: { id: lesson.id, titleUz: lesson.titleUz, titleRu: lesson.titleRu },
      course: lesson.module.course,
      status,
      tab: tabOf[status],
      score: submissions[0]?.score ?? null,
      dueAt: deadlines[0]?.dueAt ?? null,
    };
  });
}

export type StudentTask = Awaited<ReturnType<typeof getStudentTasks>>[number];

/** What to work on next: returned work first, then the nearest deadline, then course order. */
export function nextTasks(tasks: StudentTask[], count: number) {
  const rank = (t: StudentTask) => (t.tab === "returned" ? 0 : t.status === "IN_PROGRESS" ? 1 : 2);
  return tasks
    .map((t, order) => ({ t, order }))
    .filter(({ t }) => t.tab === "todo" || t.tab === "returned")
    .sort(
      (a, b) =>
        rank(a.t) - rank(b.t) ||
        (a.t.dueAt?.getTime() ?? Infinity) - (b.t.dueAt?.getTime() ?? Infinity) ||
        a.order - b.order,
    )
    .slice(0, count)
    .map(({ t }) => t);
}

/** The teacher's latest verdicts on the student's work: one per task, newest first. */
export function getTeacherReplies(userId: string, take = 3) {
  return prisma.submission.findMany({
    where: { studentId: userId, status: { in: ["ACCEPTED", "RETURNED"] }, reviewedAt: { not: null } },
    orderBy: { reviewedAt: "desc" },
    distinct: ["assignmentId"],
    take,
    select: {
      id: true,
      status: true,
      score: true,
      teacherComment: true,
      reviewedAt: true,
      assignment: { select: { id: true, titleUz: true, titleRu: true, maxScore: true } },
    },
  });
}
