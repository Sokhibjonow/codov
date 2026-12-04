import { after } from "next/server";
import { isLocale } from "@/i18n/config";
import { ru } from "@/i18n/dictionaries/ru";
import { uz } from "@/i18n/dictionaries/uz";
import { prisma } from "./db";
import { describeNotification } from "./notification-text";
import type { NotificationData, NotificationType } from "./notifications";
import { SITE_URL } from "./site";
import { sendToChat, telegramConfigured, tg } from "./telegram";

// The bell, copied to Telegram. Students and parents who linked the bot get the events that matter
// to them; the teacher gets new works in the admin chat (TELEGRAM_ADMIN_CHAT_ID), next to requests
// and help questions. Without TELEGRAM_BOT_TOKEN (previews, local) nothing here runs.

/** Events worth a Telegram message for students and parents. The rest stay in the bell only. */
const FOR_PEOPLE = new Set<NotificationType>([
  "submission.reviewed",
  "assignment.new",
  "deadline.soon",
  "attendance.absent",
  "help.answered",
  "certificate.issued",
  "portfolio.opened",
  "announcement",
]);

const ICON: Partial<Record<NotificationType, string>> = {
  "assignment.new": "📝",
  "deadline.soon": "⏰",
  "attendance.absent": "📅",
  "help.answered": "💬",
  "certificate.issued": "🎓",
  "portfolio.opened": "🗂",
  announcement: "📣",
};

const dictionaries = { uz, ru };
const OPEN = { uz: "Ochish", ru: "Открыть" };

export const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Sends after the response, so nobody waits on Telegram; outside a request (scripts) sends right away. */
export async function queueTelegram<K extends NotificationType>(userIds: string[], type: K, data: NotificationData[K]) {
  if (!telegramConfigured()) return;
  if (!FOR_PEOPLE.has(type) && type !== "submission.new") return;
  const job = () => deliverTelegram(userIds, type, data).catch((error) => console.error("[telegram-notify]", error));
  try {
    after(job);
  } catch {
    await job();
  }
}

async function deliverTelegram<K extends NotificationType>(userIds: string[], type: K, data: NotificationData[K]) {
  if (type === "submission.new") return sendNewWork(data as NotificationData["submission.new"]);

  const people = await prisma.user.findMany({
    where: { id: { in: userIds }, isActive: true, telegramChatId: { not: null } },
    select: { id: true, role: true, locale: true, telegramChatId: true },
  });
  for (const [i, person] of people.entries()) {
    const locale = isLocale(person.locale) ? person.locale : "uz";
    const described = describeNotification(dictionaries[locale], locale, person.role, { type, data } as never);
    if (!described) continue;
    const icon = type === "submission.reviewed" ? ((data as NotificationData["submission.reviewed"]).status === "ACCEPTED" ? "✅" : "↩️") : (ICON[type] ?? "🔔");
    const result = await sendToChat(person.telegramChatId!, `${icon} ${escapeHtml(described.text)}`, [
      [{ text: OPEN[locale], url: `${SITE_URL}${described.href}` }],
    ]);
    if (result === "blocked") await forgetChat(person.telegramChatId!);
    // Telegram allows about 30 messages a second; a group announcement stays well under that
    if (i < people.length - 1) await pause(40);
  }
}

/** A student handed in work: one message to the teacher's chat, with a button straight to the review. */
async function sendNewWork(data: NotificationData["submission.new"]) {
  const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (!chatId) return;
  const title = data.titleRu || data.titleUz;
  await tg("sendMessage", {
    chat_id: chatId,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    text: [`<b>Новая работа на проверку</b>`, "", `Ученик: ${escapeHtml(data.studentName)}`, `Задание: «${escapeHtml(title)}»`].join("\n"),
    reply_markup: { inline_keyboard: [[{ text: "Открыть и проверить", url: `${SITE_URL}/admin/submissions/${data.submissionId}` }]] },
  });
}

/** The person blocked the bot: stop writing to that chat (every account linked to it). */
export async function forgetChat(chatId: string) {
  await prisma.user.updateMany({ where: { telegramChatId: chatId }, data: { telegramChatId: null, telegramLinkedAt: null } });
}
