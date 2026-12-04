import { isLocale, type Locale } from "@/i18n/config";
import { prisma } from "../db";
import { SITE_URL } from "../site";
import { sendToChat, telegramConfigured } from "../telegram";
import { maybeSendSummary } from "./recordings";
import { closeRoom } from "./rooms";
import { closeFinishedLessons, ensureLessons, tashkentClock } from "./schedule";

// Online lessons on a clock, run from /api/cron/telegram every 5 minutes:
//   • lessons for the coming week are made from the slots
//   • lessons whose time is over are closed (their video room is deleted)
//   • recording summaries that waited for late parts go out
//   • 10 minutes before a lesson: the student and their parents get the link in Telegram
// Each reminder is claimed in OnlineLesson.reminderSentAt before sending: never twice.

const MINUTE = 60_000;
/** With a 5-minute scheduler, the reminder lands 10–15 minutes before the start */
const REMIND_BEFORE_MIN = 15;

/** Where the student enters: their cabinet (with sign-in if needed), or the secret link for a student without an account */
export const studentLessonUrl = (lesson: { id: string; joinToken: string; guestLink: boolean }) =>
  lesson.guestLink ? `${SITE_URL}/onlayn/${lesson.joinToken}` : `${SITE_URL}/student/online/${lesson.id}`;

const REMINDER: Record<Locale, (time: string) => string> = {
  uz: (time) => `⏰ <b>Onlayn dars bugun ${time} da</b>\nXona dars boshlanishidan 5 daqiqa oldin ochiladi. Kamera va mikrofonni tayyorlab qo‘ying.`,
  ru: (time) => `⏰ <b>Онлайн-урок сегодня в ${time}</b>\nКомната откроется за 5 минут до начала. Подготовьте камеру и микрофон.`,
};
const BUTTON: Record<Locale, string> = { uz: "Darsga kirish", ru: "Войти на урок" };

export async function runOnlineJobs(now = new Date()) {
  const made = await ensureLessons(now);

  const closed = await closeFinishedLessons(now);
  if (closed.length) {
    const rooms = await prisma.onlineLesson.findMany({ where: { id: { in: closed } }, select: { id: true, providerRoom: true } });
    for (const room of rooms) await closeRoom(room);
  }

  const waiting = await prisma.onlineLesson.findMany({
    where: { summarySentAt: null, segments: { some: {} }, startsAt: { gt: new Date(now.getTime() - 3 * 24 * 60 * MINUTE), lt: now } },
    select: { id: true },
  });
  for (const lesson of waiting) await maybeSendSummary(lesson.id, now);

  let reminders = 0;
  if (telegramConfigured()) {
    const soon = await prisma.onlineLesson.findMany({
      where: {
        status: "SCHEDULED",
        reminderSentAt: null,
        startsAt: { gt: now, lte: new Date(now.getTime() + REMIND_BEFORE_MIN * MINUTE) },
      },
      include: {
        student: {
          select: {
            isActive: true,
            locale: true,
            telegramChatId: true,
            parents: { select: { parent: { select: { isActive: true, locale: true, telegramChatId: true } } } },
          },
        },
      },
    });
    for (const lesson of soon) {
      const claimed = await prisma.onlineLesson.updateMany({ where: { id: lesson.id, reminderSentAt: null }, data: { reminderSentAt: now } });
      if (claimed.count === 0 || !lesson.student.isActive) continue;
      const people = [lesson.student, ...lesson.student.parents.map((p) => p.parent)].filter((p) => p.isActive && p.telegramChatId);
      const chats = new Set<string>();
      for (const person of people) {
        if (chats.has(person.telegramChatId!)) continue;
        chats.add(person.telegramChatId!);
        const locale: Locale = isLocale(person.locale) ? person.locale : "uz";
        await sendToChat(person.telegramChatId!, REMINDER[locale](tashkentClock(lesson.startsAt)), [
          [{ text: BUTTON[locale], url: studentLessonUrl(lesson) }],
        ]);
        reminders++;
      }
    }
  }
  return { made, closed: closed.length, reminders };
}
