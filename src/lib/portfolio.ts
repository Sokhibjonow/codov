import crypto from "node:crypto";
import { cache } from "react";
import { prisma } from "./db";
import { DIRECTIONS, directionOfCourse } from "./landing/directions";
import { getStudentCourses } from "./learning";

// A student's public page: the code works the teacher accepted, shown to anyone with the link.
// Only the first name and the first letter of the last name; no scores, groups, teacher comments or contacts.

// Lowercase, no look-alikes (0/o, 1/l/i): the link is read out and typed by people
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const CODE_LENGTH = 10;

export const newPortfolioCode = () => Array.from(crypto.randomBytes(CODE_LENGTH), (b) => ALPHABET[b % ALPHABET.length]).join("");
export const isPortfolioCode = (code: string) => /^[a-z0-9]{6,16}$/.test(code);
export const portfolioPath = (code: string) => `/p/${code}`;

/** "Madina K.": the public page never shows the full last name */
export function publicName(user: { firstName: string; lastName: string }) {
  const initial = [...user.lastName.trim()][0];
  return initial ? `${user.firstName} ${initial.toUpperCase()}.` : user.firstName;
}

/** The latest accepted version of each code task: what goes on the page (hidden ones included). */
export function getAcceptedWorks(userId: string) {
  return prisma.submission.findMany({
    where: { studentId: userId, status: "ACCEPTED", assignment: { kind: "CODE" } },
    orderBy: { createdAt: "desc" },
    distinct: ["assignmentId"],
    select: {
      id: true,
      assignmentId: true,
      score: true,
      reviewedAt: true,
      createdAt: true,
      html: true,
      css: true,
      js: true,
      assignment: {
        select: {
          titleUz: true,
          titleRu: true,
          maxScore: true,
          lesson: { select: { titleUz: true, titleRu: true, module: { select: { course: { select: { titleUz: true, titleRu: true } } } } } },
        },
      },
    },
  });
}

export type PortfolioWork = Awaited<ReturnType<typeof getAcceptedWorks>>[number];

/** The work shown big at the top: the student's choice, else the best score, newest first. */
export function featuredWork(works: PortfolioWork[], featuredId: string | null) {
  const chosen = featuredId ? works.find((w) => w.assignmentId === featuredId) : undefined;
  if (chosen) return chosen;
  const ratio = (w: PortfolioWork) => (w.score ?? 0) / (w.assignment.maxScore || 100);
  return works.reduce<PortfolioWork | undefined>((best, w) => (!best || ratio(w) > ratio(best) ? w : best), undefined) ?? null;
}

const portfolioSelect = {
  id: true,
  userId: true,
  code: true,
  isPublic: true,
  requestedAt: true,
  consentAt: true,
  consentBy: { select: { firstName: true, lastName: true } },
  hidden: true,
  featuredId: true,
  landing: true,
  views: true,
  user: { select: { firstName: true, lastName: true, createdAt: true, isActive: true, role: true } },
} as const;

/** A portfolio anyone may see by its code; null when there is none, it is closed, or the student left. */
export const findOpenPortfolio = cache(async (code: string) => {
  if (!isPortfolioCode(code)) return null;
  const p = await prisma.portfolio.findUnique({ where: { code }, select: portfolioSelect });
  if (!p || !p.isPublic || !p.user.isActive || p.user.role !== "STUDENT") return null;
  return p;
});

/** Everything the public page shows (once per request: the layout and the page share it). */
export const loadPublicPortfolio = cache(async (code: string) => {
  const portfolio = await findOpenPortfolio(code);
  if (!portfolio) return null;
  const hidden = new Set(portfolio.hidden);
  const [works, courses, certificates, lead] = await Promise.all([
    getAcceptedWorks(portfolio.userId),
    getStudentCourses(portfolio.userId),
    prisma.certificate.findMany({
      where: { userId: portfolio.userId },
      orderBy: { issuedAt: "desc" },
      // No code: the check page /c/<code> shows the full name
      select: { courseTitleUz: true, courseTitleRu: true, issuedAt: true },
    }),
    prisma.lead.findFirst({ where: { studentId: portfolio.userId, direction: { not: null } }, orderBy: { createdAt: "desc" }, select: { direction: true } }),
  ]);
  const visible = works.filter((w) => !hidden.has(w.assignmentId));
  const started = courses.filter((c) => c.done > 0);
  // The course shown next to the name: the one with the most lessons done (the newest of equals)
  const mainCourse = started.reduce<(typeof started)[number] | null>((best, c) => (!best || c.done >= best.done ? c : best), null);
  // What the invitation at the end speaks about: the direction of the course shown, else of the request
  // the family once sent, else programming (the page is made of code anyway)
  const direction =
    (mainCourse && directionOfCourse(mainCourse.titleUz)) ??
    started.map((c) => directionOfCourse(c.titleUz)).find(Boolean) ??
    DIRECTIONS.find((d) => d.lead === lead?.direction) ??
    DIRECTIONS.find((d) => d.slug === "code")!;
  return {
    portfolio,
    mainCourse,
    direction,
    name: publicName(portfolio.user),
    works: visible,
    featured: featuredWork(visible, portfolio.featuredId),
    courses: started,
    certificates,
    lessonsDone: started.reduce((sum, c) => sum + c.done, 0),
  };
});

/** The student's portfolio row, if they asked for one or the teacher opened it. */
export function getOwnPortfolio(userId: string) {
  return prisma.portfolio.findUnique({ where: { userId }, select: portfolioSelect });
}

/** How many different code tasks of the student were accepted (what the page would show). */
export async function countAcceptedWorks(userId: string) {
  const rows = await prisma.submission.findMany({
    where: { studentId: userId, status: "ACCEPTED", assignment: { kind: "CODE" } },
    distinct: ["assignmentId"],
    select: { assignmentId: true },
  });
  return rows.length;
}
