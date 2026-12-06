import { cache } from "react";
import { prisma } from "@/lib/db";
import { publicName } from "@/lib/portfolio";
import { directionOfCourse, type DirectionSlug } from "./directions";
import { worksFor, type StudentWork } from "./showcase";

// Students' works the teacher marked «show on the site» (Portfolio.landing, setWorkOnLanding). Checked again on
// every page view: the portfolio is open, the parent's consent is written down, the student is active, the work
// is still accepted and not hidden by the student. Closing the page takes its works off at once.

const HOME_LIMIT = 3;
const DIRECTION_LIMIT = 6;

const platformWorks = cache(async (): Promise<StudentWork[]> => {
  const portfolios = await prisma.portfolio.findMany({
    where: { isPublic: true, consentAt: { not: null }, NOT: { landing: { isEmpty: true } }, user: { isActive: true, role: "STUDENT" } },
    orderBy: { updatedAt: "desc" },
    select: { code: true, userId: true, landing: true, hidden: true, user: { select: { firstName: true, lastName: true } } },
  });
  const wanted = portfolios
    .map((p) => ({ studentId: p.userId, ids: p.landing.filter((a) => !p.hidden.includes(a)) }))
    .filter((w) => w.ids.length > 0);
  if (wanted.length === 0) return [];
  const submissions = await prisma.submission.findMany({
    where: { status: "ACCEPTED", assignment: { kind: "CODE" }, OR: wanted.map((w) => ({ studentId: w.studentId, assignmentId: { in: w.ids } })) },
    orderBy: { createdAt: "desc" },
    // The latest accepted version of each work, as on the portfolio page
    distinct: ["studentId", "assignmentId"],
    select: {
      studentId: true,
      assignmentId: true,
      html: true,
      css: true,
      js: true,
      assignment: { select: { titleUz: true, titleRu: true, lesson: { select: { module: { select: { course: { select: { titleUz: true } } } } } } } },
    },
  });
  const byKey = new Map(submissions.map((s) => [`${s.studentId}:${s.assignmentId}`, s]));
  // Each student's works in the order the teacher marked them (newest first); students take turns, so the home
  // page shows different children before a second work of the same one
  const queues = portfolios.map((p) =>
    p.landing
      .map((assignmentId) => byKey.get(`${p.userId}:${assignmentId}`))
      .filter((s) => s !== undefined)
      .map(
        (s): StudentWork => ({
          code: { html: s.html, css: s.css, js: s.js },
          href: `/p/${p.code}/${s.assignmentId}`,
          title: { uz: s.assignment.titleUz, ru: s.assignment.titleRu || s.assignment.titleUz },
          student: publicName(p.user),
          direction: directionOfCourse(s.assignment.lesson.module.course.titleUz)?.slug ?? "code",
        }),
      ),
  );
  const out: StudentWork[] = [];
  for (let round = 0; queues.some((q) => q.length > round); round++) {
    for (const q of queues) if (q[round]) out.push(q[round]);
  }
  return out;
});

/**
 * The works block of the home page (no direction) or of a direction page: the owner's own screenshots
 * (showcase.ts) first, then the marked platform works of that direction. A database problem leaves only the first.
 */
export async function landingWorks(direction?: DirectionSlug): Promise<StudentWork[]> {
  const own = worksFor(direction);
  const platform = await platformWorks().catch((error) => {
    console.error("[landing-works]", error);
    return [] as StudentWork[];
  });
  const fitting = direction ? platform.filter((w) => w.direction === direction) : platform;
  const limit = direction ? DIRECTION_LIMIT : HOME_LIMIT;
  return [...own, ...fitting].slice(0, Math.max(limit, own.length));
}
