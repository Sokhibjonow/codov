"use server";

import { revalidatePath } from "next/cache";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { formText } from "@/lib/action-state";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { notify } from "@/lib/notifications";
import { SITE_URL } from "@/lib/site";
import { sendToChat } from "@/lib/telegram";
import { escapeHtml } from "@/lib/telegram-notify";

const AUDIENCES = ["ALL", "STUDENTS", "PARENTS"] as const;
type Audience = (typeof AUDIENCES)[number];

export type AnnouncementState =
  | {
      ok: boolean;
      message?: string;
      /** Step two: how many people the announcement would reach, shown before anything is sent */
      confirm?: { count: number; telegram: number };
      /** Set once really sent, so the form starts empty again */
      sentId?: string;
    }
  | undefined;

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

/**
 * One form, three buttons (`intent`):
 *   check — count the recipients and ask to confirm; nothing is sent
 *   send  — send to everyone counted (asks again if the count changed since the check)
 *   self  — a test: only into the teacher's own bell and the teacher's Telegram chat, not kept in the list
 */
export async function announcementAction(_prev: AnnouncementState, formData: FormData): Promise<AnnouncementState> {
  const admin = await requireUser("ADMIN");
  const { t } = await getDictionary();
  const ta = t.announcements;

  const text = formText(formData, "text").slice(0, 1500);
  if (!text) return { ok: false, message: ta.errorEmpty };
  const intent = formText(formData, "intent");

  if (intent === "self") {
    await notify([admin.id], "announcement", { announcementId: "test", text });
    const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
    const inTelegram =
      Boolean(chatId) &&
      (await sendToChat(chatId!, `📣 ${escapeHtml(text)}`, [[{ text: "Ochish", url: `${SITE_URL}/student` }]])) === "ok";
    return { ok: true, message: inTelegram ? ta.sentToMe : ta.sentToMeBell };
  }

  const audience = formText(formData, "audience") as Audience;
  if (!AUDIENCES.includes(audience)) return { ok: false, message: ta.errorEmpty };
  const groupId = formText(formData, "groupId") || null;
  const group = groupId ? await prisma.group.findUnique({ where: { id: groupId }, select: { id: true, name: true } }) : null;
  if (groupId && !group) return { ok: false, message: t.common.errors.notFound };

  const { ids, inTelegram } = await announcementRecipients(audience, group?.id ?? null);
  if (ids.length === 0) return { ok: false, message: ta.errorNobody };
  const confirm = { count: ids.length, telegram: inTelegram };

  if (intent !== "send") return { ok: true, confirm };
  // Someone joined or left between the check and the click: show the new numbers instead of guessing
  if (Number(formText(formData, "confirmCount")) !== ids.length) return { ok: false, message: ta.countChanged, confirm };

  const row = await prisma.announcement.create({
    data: { text, audience, groupId: group?.id ?? null, groupName: group?.name ?? null, recipients: ids.length, authorId: admin.id },
  });
  await notify(ids, "announcement", { announcementId: row.id, text });

  revalidatePath("/admin/announcements");
  return { ok: true, message: format(ta.sent, { count: ids.length, telegram: inTelegram }), sentId: row.id };
}
