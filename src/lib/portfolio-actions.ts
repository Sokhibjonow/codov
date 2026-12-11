"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { getDictionary } from "@/i18n/server";
import { fail, formText, type ActionState } from "./action-state";
import { getCurrentUser } from "./auth";
import { prisma } from "./db";
import { isDateString, tashkentToday, toDbDate } from "./format";
import { notify } from "./notifications";
import { newPortfolioCode } from "./portfolio";
import { fullName } from "./users";

// Who may do what:
//   the student asks to open the page, arranges the works, closes it, renews the link;
//   only the teacher opens it, and only after writing down the day the parent agreed;
//   only the teacher puts a work on the public site, and only while the page is open with that consent.

const id = z.string().min(1).max(64);

async function student() {
  const user = await getCurrentUser();
  return user?.role === "STUDENT" ? user : null;
}

async function teacher() {
  const user = await getCurrentUser();
  return user?.role === "ADMIN" ? user : null;
}

function refresh(studentId: string, code?: string) {
  revalidatePath("/student", "layout");
  revalidatePath(`/admin/students/${studentId}`);
  revalidatePath(`/parent/children/${studentId}`);
  if (code) revalidatePath(`/p/${code}`, "layout");
  // The landing pages are static: a closed page, a hidden work or withdrawn consent leaves the site at once
  revalidatePath("/", "layout");
}

/** The student's row, created closed with a fresh code the first time (retrying on a code clash). */
async function ensurePortfolio(userId: string) {
  for (let i = 0; i < 5; i++) {
    const existing = await prisma.portfolio.findUnique({ where: { userId }, select: { code: true, isPublic: true } });
    if (existing) return existing;
    try {
      return await prisma.portfolio.create({ data: { userId, code: newPortfolioCode() }, select: { code: true, isPublic: true } });
    } catch (error) {
      if ((error as { code?: string }).code !== "P2002") throw error;
    }
  }
  throw new Error("no free portfolio code");
}

/** The student asks the teacher to open the page; the teacher gets a notice. */
export async function requestPortfolio(): Promise<{ ok: boolean }> {
  const user = await student();
  if (!user) return { ok: false };
  const p = await ensurePortfolio(user.id);
  if (p.isPublic) return { ok: true };
  await prisma.portfolio.update({ where: { userId: user.id }, data: { requestedAt: new Date() } });
  after(async () => {
    const admins = await prisma.user.findMany({ where: { role: "ADMIN", isActive: true }, select: { id: true } });
    await notify(admins.map((a) => a.id), "portfolio.requested", { studentId: user.id, studentName: fullName(user) });
  });
  refresh(user.id, p.code);
  return { ok: true };
}

export async function cancelPortfolioRequest(): Promise<{ ok: boolean }> {
  const user = await student();
  if (!user) return { ok: false };
  await prisma.portfolio.updateMany({ where: { userId: user.id }, data: { requestedAt: null } });
  refresh(user.id);
  return { ok: true };
}

/** The student closes the page; opening it again goes through the teacher. */
export async function closeOwnPortfolio(): Promise<{ ok: boolean }> {
  const user = await student();
  if (!user) return { ok: false };
  const p = await prisma.portfolio.findUnique({ where: { userId: user.id }, select: { code: true } });
  if (!p) return { ok: false };
  // The works on the public site go with it (a reopened page starts without them)
  await prisma.portfolio.update({ where: { userId: user.id }, data: { isPublic: false, requestedAt: null, landing: [] } });
  refresh(user.id, p.code);
  return { ok: true };
}

/** A new link: the old one stops working at once (shared in the wrong place, say). */
export async function renewPortfolioLink(): Promise<{ ok: boolean }> {
  const user = await student();
  if (!user) return { ok: false };
  const existing = await prisma.portfolio.findUnique({ where: { userId: user.id }, select: { code: true } });
  if (!existing) return { ok: false };
  for (let i = 0; i < 5; i++) {
    try {
      await prisma.portfolio.update({ where: { userId: user.id }, data: { code: newPortfolioCode(), views: 0 } });
      refresh(user.id, existing.code);
      return { ok: true };
    } catch (error) {
      if ((error as { code?: string }).code !== "P2002") throw error;
    }
  }
  return { ok: false };
}

/** Shows or hides one work on the page. */
export async function setWorkHidden(assignmentId: string, hidden: boolean): Promise<{ ok: boolean }> {
  const user = await student();
  if (!user || !id.safeParse(assignmentId).success || typeof hidden !== "boolean") return { ok: false };
  const p = await prisma.portfolio.findUnique({ where: { userId: user.id }, select: { code: true, hidden: true, featuredId: true, landing: true } });
  if (!p) return { ok: false };
  const set = new Set(p.hidden);
  if (hidden) set.add(assignmentId);
  else set.delete(assignmentId);
  await prisma.portfolio.update({
    where: { userId: user.id },
    // A hidden work can't stay the main one, nor on the public site
    data: {
      hidden: [...set],
      ...(hidden && p.featuredId === assignmentId && { featuredId: null }),
      ...(hidden && { landing: p.landing.filter((a) => a !== assignmentId) }),
    },
  });
  refresh(user.id, p.code);
  return { ok: true };
}

/** Picks the work shown big at the top (null: the best one is picked automatically). */
export async function setFeaturedWork(assignmentId: string | null): Promise<{ ok: boolean }> {
  const user = await student();
  if (!user || (assignmentId !== null && !id.safeParse(assignmentId).success)) return { ok: false };
  const p = await prisma.portfolio.findUnique({ where: { userId: user.id }, select: { code: true, hidden: true } });
  if (!p) return { ok: false };
  if (assignmentId) {
    const accepted = await prisma.submission.count({ where: { studentId: user.id, assignmentId, status: "ACCEPTED", assignment: { kind: "CODE" } } });
    if (!accepted) return { ok: false };
  }
  await prisma.portfolio.update({
    where: { userId: user.id },
    data: { featuredId: assignmentId, ...(assignmentId && { hidden: p.hidden.filter((h) => h !== assignmentId) }) },
  });
  refresh(user.id, p.code);
  return { ok: true };
}

/** The teacher opens the page, writing down that (and when) the parent agreed. */
export async function openPortfolio(studentId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await teacher();
  const { t } = await getDictionary();
  const tp = t.portfolio;
  if (!admin || !id.safeParse(studentId).success) return fail(t.common.errors.generic);
  if (formData.get("consent") !== "on") return fail(tp.consentRequired);
  const day = formText(formData, "consentAt");
  // Not in the future, and not from before the platform existed
  if (!isDateString(day) || day > tashkentToday() || day < "2026-01-01") return fail(tp.consentDateInvalid);

  const child = await prisma.user.findFirst({ where: { id: studentId, role: "STUDENT", isActive: true }, select: { id: true } });
  if (!child) return fail(t.common.errors.notFound);
  const { code } = await ensurePortfolio(studentId);
  await prisma.portfolio.update({
    where: { userId: studentId },
    data: { isPublic: true, requestedAt: null, consentAt: toDbDate(day), consentById: admin.id },
  });
  after(() => notify([studentId], "portfolio.opened", {}));
  refresh(studentId, code);
  return { ok: true, message: tp.adminOpened };
}

/** The teacher closes the page (the parent changed their mind, or the page shouldn't be public). */
export async function closePortfolio(studentId: string): Promise<void> {
  const admin = await teacher();
  if (!admin || !id.safeParse(studentId).success) return;
  const p = await prisma.portfolio.findUnique({ where: { userId: studentId }, select: { code: true } });
  if (!p) return;
  await prisma.portfolio.update({ where: { userId: studentId }, data: { isPublic: false, requestedAt: null, landing: [] } });
  refresh(studentId, p.code);
}

/**
 * «Show on the site»: the teacher puts one of the student's works on the home page and its direction page, or
 * takes it off. Only while the page is open with the parent's consent, and only an accepted code work the student
 * hasn't hidden.
 */
export async function setWorkOnLanding(studentId: string, assignmentId: string, on: boolean): Promise<void> {
  const admin = await teacher();
  if (!admin || !id.safeParse(studentId).success || !id.safeParse(assignmentId).success || typeof on !== "boolean") return;
  const p = await prisma.portfolio.findUnique({
    where: { userId: studentId },
    select: { code: true, isPublic: true, consentAt: true, hidden: true, landing: true, user: { select: { isActive: true, role: true } } },
  });
  if (!p) return;
  const rest = p.landing.filter((a) => a !== assignmentId);
  if (on) {
    if (!p.isPublic || !p.consentAt || !p.user.isActive || p.user.role !== "STUDENT" || p.hidden.includes(assignmentId)) return;
    const accepted = await prisma.submission.count({ where: { studentId, assignmentId, status: "ACCEPTED", assignment: { kind: "CODE" } } });
    if (!accepted) return;
  }
  await prisma.portfolio.update({ where: { userId: studentId }, data: { landing: on ? [assignmentId, ...rest] : rest } });
  refresh(studentId, p.code);
  revalidatePath("/", "layout");
}
