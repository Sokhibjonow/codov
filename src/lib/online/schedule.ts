import { randomBytes } from "node:crypto";
import { prisma } from "../db";
import { addDays, tashkentToday } from "../format";

// Online lessons on a weekly schedule. Times are Tashkent (UTC+5 all year, no daylight saving).
// A slot (student + weekday + time + its one Google Meet link) makes one lesson per week; lessons are made
// a week ahead. Each lesson has its own secret token (the page of a student without an account) and, with
// Daily switched on, its own video room.

const MINUTE = 60_000;
/** The student may come in this long before the start */
export const STUDENT_EARLY_MIN = 5;
/** The teacher may open the room a little earlier (to set up the screen) */
export const TEACHER_EARLY_MIN = 15;
/** The room stays open this long after the planned end (lessons run over) */
export const LATE_MIN = 15;
/** The secret link of a student without an account opens this long before the start (and closes with the room) */
export const GUEST_EARLY_MIN = 60;
/** Lessons are made this many days ahead */
const AHEAD_DAYS = 8;

export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

export function newJoinToken() {
  return randomBytes(18).toString("base64url");
}

/** "19:15" → 1155; null if it isn't a time */
export function parseTime(value: string) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [h, m] = [Number(match[1]), Number(match[2])];
  return h < 24 && m < 60 ? h * 60 + m : null;
}

export function formatTime(minute: number) {
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

/** 1 = Monday … 7 = Sunday, for a Tashkent calendar day "YYYY-MM-DD" */
export function isoWeekday(day: string) {
  return new Date(`${day}T00:00:00Z`).getUTCDay() || 7;
}

/** The moment a Tashkent day + minute happens */
export function tashkentMoment(day: string, minute: number) {
  return new Date(`${day}T${formatTime(minute)}:00+05:00`);
}

/** "19:15" of a moment, Tashkent time */
export function tashkentClock(date: Date) {
  return new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tashkent" }).format(date);
}

export type LessonTimes = { startsAt: Date; durationMin: number };

export function lessonEnd(lesson: LessonTimes) {
  return new Date(lesson.startsAt.getTime() + lesson.durationMin * MINUTE);
}

export function opensAt(lesson: LessonTimes, who: "teacher" | "student") {
  return new Date(lesson.startsAt.getTime() - (who === "teacher" ? TEACHER_EARLY_MIN : STUDENT_EARLY_MIN) * MINUTE);
}

export function closesAt(lesson: LessonTimes) {
  return new Date(lessonEnd(lesson).getTime() + LATE_MIN * MINUTE);
}

/**
 * Where the secret link /onlayn/<token> leads to the lesson at all: from an hour before the start until the room
 * closes. Before: only «opens at …»; after, or cancelled: «the lesson is over». An old link that leaked gives
 * nothing, and the Meet link itself only comes while the room is open (the student API, phase "open").
 */
export function guestLinkState(lesson: LessonTimes & { status: string }, now = new Date()): "before" | "on" | "after" {
  if (lesson.status !== "SCHEDULED") return "after";
  if (now.getTime() < lesson.startsAt.getTime() - GUEST_EARLY_MIN * MINUTE) return "before";
  return now > closesAt(lesson) ? "after" : "on";
}

export type Phase = "early" | "open" | "over" | "cancelled";

export function lessonPhase(lesson: LessonTimes & { status: string }, who: "teacher" | "student", now = new Date()): Phase {
  if (lesson.status === "CANCELLED") return "cancelled";
  if (lesson.status === "ENDED") return "over";
  if (now < opensAt(lesson, who)) return "early";
  if (now > closesAt(lesson)) return "over";
  return "open";
}

/**
 * Makes the lessons of every active slot for the coming week (idempotent: one lesson per slot and start).
 * Lessons already over are not made.
 */
export async function ensureLessons(now = new Date()) {
  const slots = await prisma.onlineSlot.findMany({ where: { isActive: true, student: { isActive: true } } });
  if (slots.length === 0) return 0;
  const today = tashkentToday();
  const rows: { slotId: string; studentId: string; startsAt: Date; durationMin: number; meetUrl: string | null; guestLink: boolean; joinToken: string }[] = [];
  for (let i = 0; i < AHEAD_DAYS; i++) {
    const day = addDays(today, i);
    const weekday = isoWeekday(day);
    for (const slot of slots) {
      if (slot.weekday !== weekday) continue;
      const startsAt = tashkentMoment(day, slot.startMinute);
      if (lessonEnd({ startsAt, durationMin: slot.durationMin }) <= now) continue;
      rows.push({
        slotId: slot.id,
        studentId: slot.studentId,
        startsAt,
        durationMin: slot.durationMin,
        meetUrl: slot.meetUrl,
        guestLink: slot.guestLink,
        joinToken: newJoinToken(),
      });
    }
  }
  if (rows.length === 0) return 0;
  const { count } = await prisma.onlineLesson.createMany({ data: rows, skipDuplicates: true });
  return count;
}

/**
 * After a slot changes or is switched off: its future lessons that nobody has opened yet are removed
 * (they are only placeholders: no links sent, no recordings), so ensureLessons makes them again from the
 * new time. Lessons starting within 15 minutes are left alone: the student may already have the link.
 */
export async function dropUntouchedLessons(slotId: string, now = new Date()) {
  await prisma.onlineLesson.deleteMany({
    where: {
      slotId,
      status: "SCHEDULED",
      startsAt: { gt: new Date(now.getTime() + 15 * MINUTE) },
      reminderSentAt: null,
      teacherSeenAt: null,
      studentSeenAt: null,
      segments: { none: {} },
    },
  });
}

/** Lessons whose time is over are closed: the room goes away, the recording summary can be sent. */
export async function closeFinishedLessons(now = new Date()) {
  const open = await prisma.onlineLesson.findMany({
    where: { status: "SCHEDULED", startsAt: { lt: now } },
    select: { id: true, startsAt: true, durationMin: true },
  });
  const over = open.filter((l) => closesAt(l) < now).map((l) => l.id);
  if (over.length === 0) return [];
  await prisma.onlineLesson.updateMany({
    where: { id: { in: over }, status: "SCHEDULED" },
    data: { status: "ENDED", endedAt: now, recordingNow: false },
  });
  return over;
}

export const SAFE_URL = /^https:\/\/[^\s<>"']+$/;

/** A Meet address: only https links, so a page never shows a javascript: link. null = empty, undefined = bad */
export function cleanMeetUrl(value: string) {
  const url = value.trim();
  if (!url) return null;
  return SAFE_URL.test(url) && url.length <= 300 ? url : undefined;
}

/** The student's online lesson today or tomorrow that isn't over yet: the card on their home page */
export async function nextOnlineLesson(studentId: string, now = new Date()) {
  const lessons = await prisma.onlineLesson.findMany({
    where: {
      studentId,
      status: "SCHEDULED",
      startsAt: { gte: new Date(now.getTime() - 4 * 60 * MINUTE), lte: new Date(now.getTime() + 24 * 60 * MINUTE) },
    },
    orderBy: { startsAt: "asc" },
    select: { id: true, startsAt: true, durationMin: true, meetUrl: true },
  });
  return lessons.find((lesson) => closesAt(lesson) > now) ?? null;
}

/** When the way in opens and closes, as the browser needs it (the join button appears and goes by itself) */
export const lessonWindow = (lesson: LessonTimes, who: "teacher" | "student") => ({
  opensAt: opensAt(lesson, who).toISOString(),
  closesAt: closesAt(lesson).toISOString(),
});
