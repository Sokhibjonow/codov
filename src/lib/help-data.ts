import { prisma } from "./db";
import { toHelpDTO } from "./help";

export const helpStudentSelect = {
  id: true,
  topic: true,
  message: true,
  status: true,
  answer: true,
  createdAt: true,
  answeredAt: true,
  seenAt: true,
  answeredBy: { select: { firstName: true } },
} as const;

/**
 * The student's latest question about this task: an open one, or an answer they haven't read yet,
 * or the last answer of the past two weeks (so it stays next to the task while they work on it).
 */
export async function getTaskHelp(studentId: string, assignmentId: string) {
  const row = await prisma.helpRequest.findFirst({
    where: {
      studentId,
      assignmentId,
      OR: [{ status: "OPEN" }, { status: "ANSWERED", OR: [{ seenAt: null }, { answeredAt: { gt: new Date(Date.now() - 14 * 86_400_000) } }] }],
    },
    orderBy: { createdAt: "desc" },
    select: helpStudentSelect,
  });
  return row ? toHelpDTO(row) : null;
}

/** For the student's home: open questions and fresh answers. */
export async function getStudentHelp(studentId: string, take = 4) {
  const rows = await prisma.helpRequest.findMany({
    where: {
      studentId,
      OR: [{ status: "OPEN" }, { status: "ANSWERED", OR: [{ seenAt: null }, { answeredAt: { gt: new Date(Date.now() - 7 * 86_400_000) } }] }],
    },
    // Unread answers first, then the waiting ones
    orderBy: [{ seenAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }],
    take,
    select: { ...helpStudentSelect, assignment: { select: { id: true, titleUz: true, titleRu: true } } },
  });
  return rows.map((row) => ({ ...toHelpDTO(row), assignment: row.assignment }));
}

/** The teacher's inbox: open questions, oldest first (whoever waited longest). */
export function getOpenHelp(take?: number) {
  return Promise.all([
    prisma.helpRequest.findMany({
      where: { status: "OPEN" },
      orderBy: { createdAt: "asc" },
      take,
      select: {
        id: true,
        topic: true,
        message: true,
        createdAt: true,
        testsPassed: true,
        testsTotal: true,
        student: { select: { id: true, firstName: true, lastName: true } },
        assignment: { select: { titleUz: true, titleRu: true } },
      },
    }),
    prisma.helpRequest.count({ where: { status: "OPEN" } }),
  ]);
}

export function countOpenHelp() {
  return prisma.helpRequest.count({ where: { status: "OPEN" } });
}

/** Answered or closed questions of the last days (the teacher's history). */
export function getRecentlyClosedHelp(days: number) {
  const since = new Date(Date.now() - days * 86_400_000);
  return prisma.helpRequest.findMany({
      where: { status: { not: "OPEN" }, OR: [{ answeredAt: { gt: since } }, { createdAt: { gt: since } }] },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        topic: true,
        status: true,
        answer: true,
        answeredById: true,
        createdAt: true,
        answeredAt: true,
        student: { select: { firstName: true, lastName: true } },
        assignment: { select: { titleUz: true, titleRu: true } },
      },
    });
}
