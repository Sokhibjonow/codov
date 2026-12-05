import { isLocale, type Locale } from "@/i18n/config";
import { prisma } from "../db";
import { SITE_URL } from "../site";
import { type InlineButton, sendToChat, telegramConfigured } from "../telegram";
import { escapeHtml } from "../telegram-notify";
import { maybeSendSummary } from "./recordings";
import { closeRoom, videoMode } from "./rooms";
import { closeFinishedLessons, ensureLessons, tashkentClock } from "./schedule";

// Online lessons on a clock, run from /api/cron/telegram every 5 minutes:
//   • lessons for the coming week are made from the slots
//   • lessons whose time is over are closed (with Daily, their video room is deleted)
//   • recording summaries that waited for late parts go out
//   • 5 minutes before a lesson: the student, their parents and the teacher (admin chat) get the way in
// Each reminder is claimed in OnlineLesson.reminderSentAt before sending: never twice.

const MINUTE = 60_000;
/**
 * The scheduler calls every 5 minutes, a little early or late: a lesson starting within 6 minutes is reminded
 * now, so with lessons on the quarter hour the reminder lands about 5 minutes before the start.
 */
const REMIND_BEFORE_MIN = 6;

/** The student's lesson page: their cabinet (with sign-in if needed), or the secret link for a student without an account */
export const studentLessonUrl = (lesson: { id: string; joinToken: string; guestLink: boolean }) =>
  lesson.guestLink ? `${SITE_URL}/onlayn/${lesson.joinToken}` : `${SITE_URL}/student/online/${lesson.id}`;

/** meet: in Google Meet, tasks in the cabinet; guest: in Meet, no account; daily: the room on the site */
type ReminderKind = "meet" | "guest" | "daily";
const REMINDER: Record<Locale, Record<ReminderKind, (time: string) => string>> = {
  uz: {
    meet: (time) =>
      `⏰ <b>Onlayn dars ${time} da boshlanadi</b>\nGoogle Meet’ga «Darsga kirish» tugmasi orqali kiring. Topshiriqlarni Codov kabinetida bajaring: o‘qituvchi kodingizni ko‘rib turadi.`,
    guest: (time) => `⏰ <b>Onlayn dars ${time} da boshlanadi</b>\nGoogle Meet’ga «Darsga kirish» tugmasi orqali kiring.`,
    daily: (time) => `⏰ <b>Onlayn dars ${time} da boshlanadi</b>\nXona ochildi. Kamera va mikrofonni tayyorlab qo‘ying.`,
  },
  ru: {
    meet: (time) =>
      `⏰ <b>Онлайн-урок начинается в ${time}</b>\nЗаходите в Google Meet кнопкой «Войти на урок». Задания делайте в кабинете Codov: преподаватель видит ваш код.`,
    guest: (time) => `⏰ <b>Онлайн-урок начинается в ${time}</b>\nЗаходите в Google Meet кнопкой «Войти на урок».`,
    daily: (time) => `⏰ <b>Онлайн-урок начинается в ${time}</b>\nКомната открыта. Подготовьте камеру и микрофон.`,
  },
};
const reminderKind = (lesson: { guestLink: boolean; meetUrl: string | null }): ReminderKind =>
  videoMode() === "daily" ? "daily" : lesson.guestLink ? "guest" : "meet";
const BUTTON: Record<Locale, { join: string; cabinet: string }> = {
  uz: { join: "Darsga kirish", cabinet: "Topshiriqlar (Codov)" },
  ru: { join: "Войти на урок", cabinet: "Задания (Codov)" },
};

type RemindedLesson = {
  id: string;
  startsAt: Date;
  joinToken: string;
  guestLink: boolean;
  meetUrl: string | null;
  student: { firstName: string; lastName: string };
};

/**
 * The student's buttons: Meet itself, then the lesson page with the tasks (a student without an account has no
 * tasks: Meet only); with Daily, only the lesson page
 */
function studentButtons(lesson: RemindedLesson, locale: Locale): InlineButton[][] {
  const page = studentLessonUrl(lesson);
  if (videoMode() === "daily" || !lesson.meetUrl) return [[{ text: BUTTON[locale].join, url: page }]];
  const meet = [{ text: BUTTON[locale].join, url: lesson.meetUrl }];
  return lesson.guestLink ? [meet] : [meet, [{ text: BUTTON[locale].cabinet, url: page }]];
}

/** The teacher's reminder goes to the admin chat (in Russian, like the rest of that chat) */
async function remindTeacher(lesson: RemindedLesson) {
  const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (!chatId) return false;
  const name = escapeHtml(`${lesson.student.firstName} ${lesson.student.lastName}`.trim());
  const room = { text: "Страница урока", url: `${SITE_URL}/admin/online/${lesson.id}/room` };
  const meet = videoMode() === "meet";
  const buttons: InlineButton[][] = meet && lesson.meetUrl ? [[{ text: "Войти на урок", url: lesson.meetUrl }], [room]] : [[room]];
  const note = meet && !lesson.meetUrl ? "\n⚠️ У слота нет ссылки Meet: добавьте её в расписании." : "";
  await sendToChat(chatId, `⏰ <b>Онлайн-урок в ${tashkentClock(lesson.startsAt)}</b>: ${name}${note}`, buttons);
  return true;
}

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
            firstName: true,
            lastName: true,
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
      if (await remindTeacher(lesson)) reminders++;
      const people = [lesson.student, ...lesson.student.parents.map((p) => p.parent)].filter((p) => p.isActive && p.telegramChatId);
      const chats = new Set<string>();
      for (const person of people) {
        if (chats.has(person.telegramChatId!)) continue;
        chats.add(person.telegramChatId!);
        const locale: Locale = isLocale(person.locale) ? person.locale : "uz";
        await sendToChat(person.telegramChatId!, REMINDER[locale][reminderKind(lesson)](tashkentClock(lesson.startsAt)), studentButtons(lesson, locale));
        reminders++;
      }
    }
  }
  return { made, closed: closed.length, reminders };
}
