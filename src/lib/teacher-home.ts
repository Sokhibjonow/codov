import { prisma } from "./db";

// What the teacher's home shows: the review queue, students who need a nudge, new requests and groups.

const DAY = 86_400_000;
/** A returned work not fixed for this long needs a reminder */
const RETURNED_STALE_DAYS = 2;
/** No drafts, submissions or logins for this long: the student has dropped out of the rhythm */
const INACTIVE_DAYS = 7;

export function getReviewQueue(take = 5) {
  return Promise.all([
    prisma.submission.findMany({
      where: { status: "NEEDS_REVIEW" },
      // Worked through oldest first, like the queue page
      orderBy: { createdAt: "asc" },
      take,
      select: {
        id: true,
        attempt: true,
        createdAt: true,
        isLate: true,
        autotestScore: true,
        aiReport: true,
        // Scanned for notes to the checker (only the few works shown)
        html: true,
        css: true,
        js: true,
        student: { select: { firstName: true, lastName: true } },
        assignment: { select: { titleUz: true, titleRu: true } },
      },
    }),
    prisma.submission.count({ where: { status: "NEEDS_REVIEW" } }),
  ]);
}

export type HelpReason =
  | { kind: "overdue"; count: number }
  | { kind: "returned"; days: number }
  | { kind: "inactive"; days: number }
  | { kind: "never" };

export type HelpStudent = { id: string; firstName: string; lastName: string; groups: string[]; reasons: HelpReason[] };

/** Students of the active (non-trial) groups who are behind: overdue tasks, unfixed returned work, or gone quiet. */
export async function getStudentsNeedingHelp(): Promise<HelpStudent[]> {
  const now = Date.now();
  const students = await prisma.user.findMany({
    where: { role: "STUDENT", isActive: true, groupMemberships: { some: { group: { isArchived: false, isTrial: false } } } },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      createdAt: true,
      lastLoginAt: true,
      groupMemberships: {
        where: { group: { isArchived: false, isTrial: false } },
        select: {
          group: {
            select: {
              name: true,
              deadlines: { where: { dueAt: { lt: new Date(now) } }, select: { assignmentId: true } },
            },
          },
        },
      },
      submissions: { orderBy: { attempt: "desc" }, select: { assignmentId: true, status: true, createdAt: true, reviewedAt: true } },
      drafts: { orderBy: { updatedAt: "desc" }, take: 1, select: { updatedAt: true } },
    },
  });

  const result: HelpStudent[] = [];
  for (const s of students) {
    const reasons: HelpReason[] = [];
    // Latest attempt per task
    const latest = new Map<string, (typeof s.submissions)[number]>();
    for (const sub of s.submissions) if (!latest.has(sub.assignmentId)) latest.set(sub.assignmentId, sub);

    const overdue = new Set(
      s.groupMemberships.flatMap((m) => m.group.deadlines.map((d) => d.assignmentId)).filter((id) => !latest.has(id)),
    );
    if (overdue.size > 0) reasons.push({ kind: "overdue", count: overdue.size });

    const returned = [...latest.values()]
      .filter((sub) => sub.status === "RETURNED" && sub.reviewedAt)
      .map((sub) => Math.floor((now - sub.reviewedAt!.getTime()) / DAY))
      .filter((days) => days >= RETURNED_STALE_DAYS);
    if (returned.length > 0) reasons.push({ kind: "returned", days: Math.max(...returned) });

    const activity = [s.lastLoginAt, s.drafts[0]?.updatedAt, s.submissions[0]?.createdAt].filter((d): d is Date => d != null);
    if (activity.length === 0) {
      // Joined some days ago and never started
      if (now - s.createdAt.getTime() > INACTIVE_DAYS * DAY) reasons.push({ kind: "never" });
    } else {
      const last = Math.max(...activity.map((d) => d.getTime()));
      const days = Math.floor((now - last) / DAY);
      if (days >= INACTIVE_DAYS) reasons.push({ kind: "inactive", days });
    }

    if (reasons.length > 0)
      result.push({ id: s.id, firstName: s.firstName, lastName: s.lastName, groups: s.groupMemberships.map((m) => m.group.name), reasons });
  }

  // The most urgent first: more overdue tasks, then the longest silence
  const weight = (h: HelpStudent) =>
    h.reasons.reduce((sum, r) => sum + (r.kind === "overdue" ? 100 * r.count : r.kind === "returned" ? 50 + r.days : r.kind === "never" ? 40 : r.days), 0);
  return result.sort((a, b) => weight(b) - weight(a));
}

export function getNewLeads(take = 3) {
  return Promise.all([
    prisma.lead.findMany({
      where: { status: "NEW" },
      orderBy: { createdAt: "desc" },
      take,
      select: { id: true, name: true, phone: true, createdAt: true, direction: true },
    }),
    prisma.lead.count({ where: { status: "NEW" } }),
  ]);
}

/** Active groups with how many students are in them and how many of their works wait for review. */
export async function getGroupsOverview() {
  const groups = await prisma.group.findMany({
    where: { isArchived: false },
    orderBy: [{ isTrial: "asc" }, { name: "asc" }],
    select: { id: true, name: true, isTrial: true, members: { select: { userId: true } } },
  });
  const waiting = await prisma.submission.groupBy({
    by: ["studentId"],
    where: { status: "NEEDS_REVIEW", studentId: { in: groups.flatMap((g) => g.members.map((m) => m.userId)) } },
    _count: { _all: true },
  });
  const waitingBy = new Map(waiting.map((w) => [w.studentId, w._count._all]));
  return groups.map((g) => ({
    id: g.id,
    name: g.name,
    isTrial: g.isTrial,
    studentIds: g.members.map((m) => m.userId),
    waiting: g.members.reduce((sum, m) => sum + (waitingBy.get(m.userId) ?? 0), 0),
  }));
}
