"use server";

import { revalidatePath } from "next/cache";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { fail, formText, type ActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { notify } from "@/lib/notifications";

const AUDIENCES = ["ALL", "STUDENTS", "PARENTS"] as const;
type Audience = (typeof AUDIENCES)[number];

/** Who gets an announcement: students (of one group or all) and/or their parents. Only active accounts. */
async function announcementRecipients(audience: Audience, groupId: string | null) {
  const students = await prisma.user.findMany({
    where: { role: "STUDENT", isActive: true, ...(groupId ? { groupMemberships: { some: { groupId } } } : {}) },
    select: { id: true, telegramChatId: true, parents: { select: { parent: { select: { id: true, isActive: true, telegramChatId: true } } } } },
  });
  const people = new Map<string, boolean>();
  if (audience !== "PARENTS") for (const s of students) people.set(s.id, Boolean(s.telegramChatId));
  if (audience !== "STUDENTS")
    for (const s of students) for (const { parent } of s.parents) if (parent.isActive) people.set(parent.id, Boolean(parent.telegramChatId));
  return { ids: [...people.keys()], inTelegram: [...people.values()].filter(Boolean).length };
}

/** A contest, an event or news: into the bell of every recipient and the Telegram of those who linked it. */
export async function sendAnnouncement(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireUser("ADMIN");
  const { t } = await getDictionary();
  const ta = t.announcements;

  const text = formText(formData, "text").slice(0, 1500);
  if (!text) return fail(ta.errorEmpty);
  const audience = formText(formData, "audience") as Audience;
  if (!AUDIENCES.includes(audience)) return fail(ta.errorEmpty);
  const groupId = formText(formData, "groupId") || null;
  const group = groupId ? await prisma.group.findUnique({ where: { id: groupId }, select: { id: true, name: true } }) : null;
  if (groupId && !group) return fail(t.common.errors.notFound);

  const { ids, inTelegram } = await announcementRecipients(audience, group?.id ?? null);
  if (ids.length === 0) return fail(ta.errorNobody);

  const row = await prisma.announcement.create({
    data: { text, audience, groupId: group?.id ?? null, groupName: group?.name ?? null, recipients: ids.length, authorId: admin.id },
  });
  await notify(ids, "announcement", { announcementId: row.id, text });

  revalidatePath("/admin/announcements");
  return { ok: true, message: format(ta.sent, { count: ids.length, telegram: inTelegram }) };
}
