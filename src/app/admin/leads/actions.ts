"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getDictionary } from "@/i18n/server";
import { fail, isUniqueViolation, type ActionState } from "@/lib/action-state";
import { format } from "@/i18n/config";
import { LEAD_STATUSES } from "@/lib/leads";
import { getTrialCourses } from "@/lib/trial";
import { generatePassword, hashPassword } from "@/lib/password";
import { connectBot, telegramConfigured } from "@/lib/telegram";

type LeadStatus = (typeof LEAD_STATUSES)[number];

/** One click on a status chip. Contacting the lead the first time stamps contactedAt. */
export async function setLeadStatus(id: string, status: LeadStatus) {
  await requireUser("ADMIN");
  if (!LEAD_STATUSES.includes(status)) return;
  const lead = await prisma.lead.findUnique({ where: { id }, select: { contactedAt: true } });
  if (!lead) return;
  await prisma.lead.update({
    where: { id },
    data: { status, ...(status !== "NEW" && !lead.contactedAt && { contactedAt: new Date() }) },
  });
  revalidatePath("/admin", "layout");
}

/**
 * Date and time of the trial lesson, typed in Tashkent time («2026-12-03T15:00»). Saving it books the lead
 * and re-arms the 2 h / 30 min reminders.
 */
export async function setTrialTime(id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser("ADMIN");
  const { t } = await getDictionary();
  const value = String(formData.get("trialAt") ?? "");
  const trialAt = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? new Date(`${value}:00+05:00`) : null;
  if (!trialAt || Number.isNaN(trialAt.getTime())) return fail(t.common.errors.required);
  await prisma.lead.update({
    where: { id },
    data: { trialAt, status: "BOOKED", reminded2hAt: null, reminded30mAt: null },
  });
  revalidatePath("/admin", "layout");
  return { ok: true, message: t.common.saved };
}

/**
 * «Akkaunt ochish» at the trial lesson: a student whose login is the phone from the request and whose temporary
 * password is shown once and replaced at the first login. A second click never makes a second account.
 */
export async function openLeadAccount(id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser("ADMIN");
  const { t } = await getDictionary();
  const lead = await prisma.lead.findUnique({ where: { id } });
  if (!lead || !["CAME", "PAID"].includes(lead.status)) return fail(t.leads.accountWrongStatus);
  if (lead.studentId) return fail(t.leads.accountExists);

  // The trial group of the chosen course: its first lessons open at once, no manual access needed
  const courseId = String(formData.get("courseId") ?? "");
  const trial = (await getTrialCourses()).find((c) => c.id === courseId);
  if (courseId && !trial) return fail(t.leads.trialGone);
  const joinTrial = trial ? { groupMemberships: { create: { groupId: trial.groupId } } } : {};

  const login = lead.phone.replace(/\D/g, "");
  const existing = await prisma.user.findUnique({ where: { login }, select: { id: true, role: true } });
  if (existing) {
    // The same phone already has an account (an earlier request or a /register sign-up): link it, keep its password
    if (existing.role !== "STUDENT") return fail(t.common.errors.loginTaken);
    await prisma.$transaction([
      prisma.lead.update({ where: { id }, data: { studentId: existing.id } }),
      ...(trial
        ? [
            prisma.groupMember.upsert({
              where: { groupId_userId: { groupId: trial.groupId, userId: existing.id } },
              update: {},
              create: { groupId: trial.groupId, userId: existing.id },
            }),
          ]
        : []),
    ]);
    revalidatePath("/admin", "layout");
    return { ok: true, message: t.leads.accountLinked };
  }

  const password = generatePassword();
  const [firstName, ...rest] = lead.name.trim().split(/\s+/);
  const student = await prisma.user
    .create({
      data: {
        role: "STUDENT",
        login,
        passwordHash: await hashPassword(password),
        firstName: firstName || lead.name,
        lastName: rest.join(" "),
        phone: lead.phone,
        locale: lead.locale,
        mustChangePassword: true,
        ...joinTrial,
      },
    })
    // Two quick clicks: the login is unique, so the second one only reports that the account exists
    .catch((error) => {
      if (isUniqueViolation(error)) return null;
      throw error;
    });
  if (!student) return fail(t.leads.accountExists);
  await prisma.lead.update({ where: { id }, data: { studentId: student.id } });
  revalidatePath("/admin", "layout");
  return {
    ok: true,
    message: trial ? format(t.leads.accountOpenedTrial, { course: trial.titleUz }) : t.leads.accountOpened,
    credentials: [{ name: lead.name, role: "STUDENT", login, password }],
  };
}

export async function deleteLead(id: string) {
  await requireUser("ADMIN");
  await prisma.lead.delete({ where: { id } }).catch(() => {});
  revalidatePath("/admin", "layout");
}

/** One click after the token is in the environment: webhook, commands and the bot's description. */
export async function connectTelegramBot(): Promise<ActionState> {
  await requireUser("ADMIN");
  const { t } = await getDictionary();
  if (!telegramConfigured()) return fail(t.leads.botNoToken);
  const ok = await connectBot();
  revalidatePath("/admin/leads");
  return ok ? { ok: true, message: t.leads.botConnectedNow } : fail(t.leads.botConnectFailed);
}
