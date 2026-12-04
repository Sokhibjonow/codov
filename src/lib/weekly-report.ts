import { isLocale, type Locale } from "@/i18n/config";
import { prisma } from "./db";
import { formatDateTime, formatDayMonth, fromDbDate } from "./format";
import { studentOpenAssignmentWhere } from "./learning";
import { pick } from "./learning-text";
import { SITE_URL } from "./site";
import { sendToChat } from "./telegram";
import { escapeHtml, forgetChat } from "./telegram-notify";
import { fullName } from "./users";

// The weekly report in Telegram, every Sunday at 19:00 Tashkent: to every linked student (their week),
// every linked parent (each child's week) and the teacher's chat (the whole center).

const DAY = 24 * 60 * 60 * 1000;
const tashkentDay = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(date);
const WEEK = 7 * DAY;
// Sunday 19:00 in Tashkent (UTC+5, no daylight saving) is Sunday 14:00 UTC
const SUNDAY = 0;
const HOUR_UTC = 14;

/** The latest Sunday 19:00 Tashkent at or before `now`: the end of the week being reported. */
export function weekEnd(now = new Date()) {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), HOUR_UTC));
  end.setUTCDate(end.getUTCDate() - ((end.getUTCDay() - SUNDAY + 7) % 7));
  if (end > now) end.setUTCDate(end.getUTCDate() - 7);
  return end;
}

const TEXT = {
  uz: {
    title: "📊 <b>Haftalik hisobot</b>",
    lessons: "📚 O‘tilgan darslar",
    works: "📝 Topshirilgan ishlar",
    accepted: "qabul qilindi",
    returned: "qayta ishlashga",
    activeDays: (n: number) => `🔥 Faol kunlar: 7 kundan <b>${n}</b>`,
    attendance: "📅 Darslarga qatnashish",
    present: "keldi",
    late: "kechikdi",
    absent: "kelmadi",
    deadlines: "⏰ Kelgusi hafta muddatlari:",
    noDeadlines: "⏰ Yaqin muddatlar yo‘q",
    quiet: "😴 Bu hafta faollik bo‘lmadi. Bir dars ham katta qadam!",
    open: "Platformani ochish",
  },
  ru: {
    title: "📊 <b>Недельный отчёт</b>",
    lessons: "📚 Пройдено уроков",
    works: "📝 Сдано работ",
    accepted: "принято",
    returned: "на доработку",
    activeDays: (n: number) => `🔥 Активных дней: <b>${n}</b> из 7`,
    attendance: "📅 Посещаемость",
    present: "был(а)",
    late: "опоздал(а)",
    absent: "пропустил(а)",
    deadlines: "⏰ Сроки на следующей неделе:",
    noDeadlines: "⏰ Близких сроков нет",
    quiet: "😴 На этой неделе активности не было. Даже один урок — уже шаг!",
    open: "Открыть платформу",
  },
};

/** One student's week in a few lines. */
export async function studentWeekLines(studentId: string, locale: Locale, end: Date) {
  const tx = TEXT[locale];
  const since = new Date(end.getTime() - WEEK);
  // Counted over exactly the reported week (Monday to Sunday 19:00), whenever the report goes out
  const [lessons, submissions, drafts, accepted, returned, attendance, upcoming] = await Promise.all([
    prisma.lessonProgress.findMany({ where: { userId: studentId, completedAt: { gte: since, lt: end } }, select: { completedAt: true } }),
    prisma.submission.findMany({ where: { studentId, createdAt: { gte: since, lt: end } }, select: { createdAt: true } }),
    prisma.codeDraft.findMany({ where: { userId: studentId, updatedAt: { gte: since, lt: end } }, select: { updatedAt: true } }),
    prisma.submission.count({ where: { studentId, status: "ACCEPTED", reviewedAt: { gte: since, lt: end } } }),
    prisma.submission.count({ where: { studentId, status: "RETURNED", reviewedAt: { gte: since, lt: end } } }),
    prisma.attendanceRecord.findMany({ where: { studentId, date: { gt: since, lte: end } }, select: { date: true, status: true } }),
    upcomingDeadlines(studentId, end),
  ]);
  const activeDays = new Set([
    ...[...lessons.map((l) => l.completedAt), ...submissions.map((x) => x.createdAt), ...drafts.map((d) => d.updatedAt)].map(tashkentDay),
    ...attendance.filter((a) => a.status === "PRESENT" || a.status === "LATE").map((a) => fromDbDate(a.date)),
  ]).size;
  const week = { lessons: lessons.length, submitted: submissions.length, accepted, activeDays };
  const count = (status: string) => attendance.filter((a) => a.status === status).length;
  const lines: string[] = [];

  if (week.lessons === 0 && week.submitted === 0 && week.activeDays === 0) lines.push(tx.quiet);
  else {
    if (week.lessons > 0) lines.push(`${tx.lessons}: <b>${week.lessons}</b>`);
    const reviewed = [week.accepted && `${tx.accepted} ${week.accepted}`, returned && `${tx.returned} ${returned}`].filter(Boolean).join(", ");
    lines.push(`${tx.works}: <b>${week.submitted}</b>${reviewed ? ` (${reviewed})` : ""}`);
    lines.push(tx.activeDays(week.activeDays));
  }
  if (attendance.length > 0) {
    const parts = [`${tx.present} ${count("PRESENT")}`, count("LATE") && `${tx.late} ${count("LATE")}`, count("ABSENT") && `${tx.absent} ${count("ABSENT")}`];
    lines.push(`${tx.attendance}: ${parts.filter(Boolean).join(", ")}`);
  }
  if (upcoming.length === 0) lines.push(tx.noDeadlines);
  else {
    lines.push(tx.deadlines);
    for (const task of upcoming) lines.push(`• «${escapeHtml(pick(locale, task.titleUz, task.titleRu))}» — ${formatDateTime(task.dueAt, locale)}`);
  }
  return lines;
}

/** Open tasks due in the coming week that the student has not handed in yet (at most five). */
async function upcomingDeadlines(studentId: string, from: Date) {
  const until = new Date(from.getTime() + WEEK);
  const tasks = await prisma.assignment.findMany({
    where: {
      ...(await studentOpenAssignmentWhere(studentId)),
      deadlines: { some: { dueAt: { gt: from, lte: until }, group: { members: { some: { userId: studentId } } } } },
      submissions: { none: { studentId, status: { in: ["SUBMITTED", "NEEDS_REVIEW", "ACCEPTED"] } } },
    },
    select: {
      titleUz: true,
      titleRu: true,
      deadlines: { where: { group: { members: { some: { userId: studentId } } } }, orderBy: { dueAt: "asc" }, take: 1, select: { dueAt: true } },
    },
  });
  return tasks
    .filter((t) => t.deadlines[0])
    .map((t) => ({ titleUz: t.titleUz, titleRu: t.titleRu, dueAt: t.deadlines[0].dueAt }))
    .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime())
    .slice(0, 5);
}

type Reader = { id: string; role: string; firstName: string; lastName: string; locale: string | null };

/** The whole message for one linked person; null when there is nothing to report (a parent with no children). */
export async function weeklyReportFor(person: Reader, end: Date) {
  const locale: Locale = isLocale(person.locale) ? person.locale : "uz";
  const period = `${formatDayMonth(new Date(end.getTime() - 6 * DAY), locale)} — ${formatDayMonth(end, locale)}`;
  const blocks: string[] = [];

  if (person.role === "PARENT") {
    const links = await prisma.parentChild.findMany({
      where: { parentId: person.id, child: { isActive: true, role: "STUDENT" } },
      orderBy: { child: { firstName: "asc" } },
      select: { child: { select: { id: true, firstName: true, lastName: true } } },
    });
    if (links.length === 0) return null;
    for (const { child } of links) {
      blocks.push([`👤 <b>${escapeHtml(fullName(child))}</b>`, ...(await studentWeekLines(child.id, locale, end))].join("\n"));
    }
  } else {
    blocks.push((await studentWeekLines(person.id, locale, end)).join("\n"));
  }
  return [`${TEXT[locale].title} · ${period}`, ...blocks].join("\n\n");
}

/**
 * Sends this week's report to up to `limit` linked people who have not had it yet. Each person is
 * claimed before sending, so overlapping scheduler calls never send twice. `processed`: people taken
 * from the queue this time (0 means everyone has had it), `sent`: messages Telegram accepted.
 */
export async function sendWeeklyReports(end: Date, limit = 20) {
  const people = await prisma.user.findMany({
    where: {
      isActive: true,
      role: { in: ["STUDENT", "PARENT"] },
      telegramChatId: { not: null },
      OR: [{ weeklyReportAt: null }, { weeklyReportAt: { lt: end } }],
    },
    select: { id: true, role: true, firstName: true, lastName: true, locale: true, telegramChatId: true },
    take: limit,
  });
  let sent = 0;
  for (const person of people) {
    const claimed = await prisma.user.updateMany({
      where: { id: person.id, OR: [{ weeklyReportAt: null }, { weeklyReportAt: { lt: end } }] },
      data: { weeklyReportAt: end },
    });
    if (claimed.count === 0) continue;
    const text = await weeklyReportFor(person, end);
    if (!text) continue;
    const locale = isLocale(person.locale) ? person.locale : "uz";
    const home = person.role === "PARENT" ? "/parent" : "/student";
    const result = await sendToChat(person.telegramChatId!, text, [[{ text: TEXT[locale].open, url: `${SITE_URL}${home}` }]]);
    if (result === "blocked") await forgetChat(person.telegramChatId!);
    if (result === "ok") sent++;
  }
  return { processed: people.length, sent };
}

/** The teacher's view of the week: requests, works, questions, who went quiet, who is linked. */
export async function adminWeeklyReport(end: Date) {
  const since = new Date(end.getTime() - WEEK);
  const quietSince = new Date(end.getTime() - 2 * WEEK);
  const [leads, submitted, reviewed, waiting, helpAsked, helpOpen, students, parentsTotal, parentsLinked] = await Promise.all([
    prisma.lead.groupBy({ by: ["status"], where: { createdAt: { gte: since, lt: end } }, _count: true }),
    prisma.submission.count({ where: { createdAt: { gte: since, lt: end } } }),
    prisma.submission.count({ where: { reviewedAt: { gte: since, lt: end } } }),
    prisma.submission.count({ where: { status: { in: ["SUBMITTED", "NEEDS_REVIEW"] } } }),
    prisma.helpRequest.count({ where: { createdAt: { gte: since, lt: end } } }),
    prisma.helpRequest.count({ where: { status: "OPEN" } }),
    prisma.user.findMany({
      where: { role: "STUDENT", isActive: true, groupMemberships: { some: { group: { isArchived: false, isTrial: false } } } },
      select: {
        firstName: true,
        lastName: true,
        lastLoginAt: true,
        telegramChatId: true,
        submissions: { where: { createdAt: { gte: quietSince } }, take: 1, select: { id: true } },
        lessonProgress: { where: { completedAt: { gte: quietSince } }, take: 1, select: { userId: true } },
      },
    }),
    prisma.user.count({ where: { role: "PARENT", isActive: true } }),
    prisma.user.count({ where: { role: "PARENT", isActive: true, telegramChatId: { not: null } } }),
  ]);
  const leadCount = (status?: string) => leads.filter((l) => !status || l.status === status).reduce((sum, l) => sum + l._count, 0);
  const quiet = students.filter((s) => !(s.lastLoginAt && s.lastLoginAt >= quietSince) && s.submissions.length === 0 && s.lessonProgress.length === 0);
  const period = `${formatDayMonth(new Date(end.getTime() - 6 * DAY), "ru")} — ${formatDayMonth(end, "ru")}`;

  const lines = [
    `📊 <b>Неделя codov</b> · ${period}`,
    "",
    `📥 Заявки: <b>${leadCount()}</b>` +
      (leadCount() ? ` (записались ${leadCount("BOOKED")}, пришли ${leadCount("CAME")}, оплатили ${leadCount("PAID")})` : ""),
    `📝 Работы: сдано <b>${submitted}</b>, проверено <b>${reviewed}</b>, ждут проверки сейчас <b>${waiting}</b>`,
    `🆘 Вопросы «помогите»: <b>${helpAsked}</b> за неделю, без ответа сейчас <b>${helpOpen}</b>`,
    `👥 Учеников в группах: <b>${students.length}</b>`,
  ];
  if (quiet.length > 0) {
    lines.push("", `😴 Не заходили 2 недели (${quiet.length}):`);
    for (const s of quiet.slice(0, 10)) lines.push(`• ${escapeHtml(fullName(s))}`);
    if (quiet.length > 10) lines.push(`…и ещё ${quiet.length - 10}`);
  }
  lines.push(
    "",
    `📲 Telegram подключили: учеников ${students.filter((s) => s.telegramChatId).length} из ${students.length}, родителей ${parentsLinked} из ${parentsTotal}`,
  );
  return lines.join("\n");
}
