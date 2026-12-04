import { createHmac } from "node:crypto";
import { prisma } from "../db";
import { escapeHtml } from "../telegram-notify";
import { tg } from "../telegram";
import { closesAt, tashkentClock } from "./schedule";

// Recordings of online lessons: the teacher's browser records MP4 parts and uploads each one through the
// Cloudflare relay (deploy/cloudflare/recording-relay) to the private Telegram channel. The video never
// passes through this server or its database; here are only the tickets that let the relay accept a part,
// and the delivery status (Telegram message id) used for captions and the end-of-lesson summary.
//
// Env (Vercel): RECORDING_RELAY_URL, RECORDING_RELAY_SECRET (the same secret as the relay's RELAY_SECRET),
// TELEGRAM_RECORDINGS_CHAT_ID (the channel; the bot is its administrator).

/** Telegram's cloud Bot API takes files up to 50 MB; the browser cuts parts well under that */
export const MAX_PART_BYTES = 49 * 1024 * 1024;
const TICKET_TTL_SEC = 2 * 60 * 60;

export function relayConfigured() {
  return Boolean(process.env.RECORDING_RELAY_URL && process.env.RECORDING_RELAY_SECRET);
}

const recordingsChat = () => process.env.TELEGRAM_RECORDINGS_CHAT_ID || null;

/** What the relay trusts: signed here, checked there with the shared secret. */
export type Ticket = {
  /** part id, only for the logs */
  p: string;
  /** caption (HTML) */
  c: string;
  /** duration in seconds, width, height */
  d: number;
  w: number;
  h: number;
  /** max body size in bytes */
  m: number;
  /** expires, unix seconds */
  x: number;
};

export function signTicket(ticket: Ticket) {
  const body = Buffer.from(JSON.stringify(ticket)).toString("base64url");
  const mac = createHmac("sha256", process.env.RECORDING_RELAY_SECRET ?? "").update(body).digest("base64url");
  return `${body}.${mac}`;
}

export function ticketFor(part: { id: string; durationSec: number; width: number; height: number; sizeBytes: number }, caption: string) {
  return signTicket({
    p: part.id,
    c: caption,
    d: part.durationSec,
    w: part.width,
    h: part.height,
    m: Math.min(MAX_PART_BYTES, part.sizeBytes + 1024),
    x: Math.floor(Date.now() / 1000) + TICKET_TTL_SEC,
  });
}

const DAY = new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Tashkent" });
const WEEKDAY = new Intl.DateTimeFormat("ru-RU", { weekday: "short", timeZone: "Asia/Tashkent" });

/** "04.12.2026, пт 19:15" */
export function lessonWhen(startsAt: Date) {
  return `${DAY.format(startsAt)}, ${WEEKDAY.format(startsAt)} ${tashkentClock(startsAt)}`;
}

const studentName = (s: { firstName: string; lastName: string }) => `${s.firstName} ${s.lastName}`.trim();

type CaptionInput = {
  student: { firstName: string; lastName: string };
  startsAt: Date;
  segment: number;
  topic: string | null;
  part: number;
  total: number | null;
};

/** The caption of one part in the channel (Russian, like the teacher's other bot messages). */
export function partCaption(c: CaptionInput) {
  const lines = [`🎥 <b>${escapeHtml(studentName(c.student))}</b> · ${lessonWhen(c.startsAt)}`];
  if (c.topic) lines.push(`Тема: ${escapeHtml(c.topic)}`);
  lines.push(`Отрезок ${c.segment} · часть ${c.part}${c.total ? ` из ${c.total}` : ""}`);
  return lines.join("\n");
}

const partWithLesson = {
  segment: { include: { lesson: { include: { student: { select: { firstName: true, lastName: true } } } } } },
} as const;

async function captionOf(partId: string) {
  const part = await prisma.recordingPart.findUniqueOrThrow({ where: { id: partId }, include: partWithLesson });
  const { segment } = part;
  return {
    part,
    caption: partCaption({
      student: segment.lesson.student,
      startsAt: segment.lesson.startsAt,
      segment: segment.number,
      topic: segment.topic,
      part: part.number,
      total: segment.partsTotal,
    }),
  };
}

/** The caption a new part is uploaded with; remembers which total it shows. */
export async function captionForUpload(partId: string) {
  const { part, caption } = await captionOf(partId);
  await prisma.recordingPart.update({ where: { id: partId }, data: { captionTotal: part.segment.partsTotal } });
  return caption;
}

/** A sent part whose caption doesn't show the final total ("part 1" → "part 1 of 3") gets it now. */
async function fixCaption(partId: string) {
  const { part, caption } = await captionOf(partId);
  const chat = recordingsChat();
  if (!chat || !part.telegramMessageId || part.segment.partsTotal === null || part.captionTotal === part.segment.partsTotal) return;
  const done = await tg("editMessageCaption", { chat_id: chat, message_id: part.telegramMessageId, caption, parse_mode: "HTML" });
  if (done) await prisma.recordingPart.update({ where: { id: partId }, data: { captionTotal: part.segment.partsTotal } });
}

export async function markDelivered(partId: string, messageId: number) {
  const part = await prisma.recordingPart.update({
    where: { id: partId },
    data: { telegramMessageId: messageId, sentAt: new Date() },
    select: { segment: { select: { lessonId: true } } },
  });
  await fixCaption(partId);
  await maybeSendSummary(part.segment.lessonId);
}

/** "Stop recording": the number of parts is known, the captions already in the channel get it. */
export async function finishSegment(segmentId: string, partsTotal: number) {
  const segment = await prisma.recordingSegment.update({
    where: { id: segmentId },
    data: { endedAt: new Date(), partsTotal },
    select: { lessonId: true, parts: { where: { sentAt: { not: null } }, select: { id: true } } },
  });
  for (const part of segment.parts) await fixCaption(part.id);
  await maybeSendSummary(segment.lessonId);
}

/** How long after the end the summary waits for late parts (uploads still running, a page reopened) */
const SUMMARY_WAIT_MS = 20 * 60_000;

/**
 * At the end of a lesson with recordings: "Запись полная", or which parts did not arrive. Sent once
 * (claimed by summarySentAt): when everything has arrived, or 20 minutes after the end at the latest.
 */
export async function maybeSendSummary(lessonId: string, now = new Date()) {
  const lesson = await prisma.onlineLesson.findUnique({
    where: { id: lessonId },
    include: {
      student: { select: { firstName: true, lastName: true } },
      segments: { orderBy: { number: "asc" }, include: { parts: { orderBy: { number: "asc" } } } },
    },
  });
  if (!lesson || lesson.summarySentAt || lesson.segments.length === 0) return;
  const ended = lesson.status === "ENDED" ? (lesson.endedAt ?? now) : closesAt(lesson) < now ? closesAt(lesson) : null;
  if (!ended) return;

  const problems: string[] = [];
  let parts = 0;
  for (const s of lesson.segments) {
    if (s.partsTotal === null) {
      const sent = s.parts.filter((p) => p.sentAt).length;
      problems.push(`отрезок ${s.number}: запись оборвалась (страница закрылась во время записи), дошло частей: ${sent}`);
      continue;
    }
    parts += s.partsTotal;
    const missing: number[] = [];
    for (let n = 1; n <= s.partsTotal; n++) if (!s.parts.find((p) => p.number === n && p.sentAt)) missing.push(n);
    if (missing.length) problems.push(`отрезок ${s.number}: не дошли части ${missing.join(", ")} из ${s.partsTotal}`);
  }
  if (problems.length && now.getTime() - ended.getTime() < SUMMARY_WAIT_MS) return;

  const claimed = await prisma.onlineLesson.updateMany({ where: { id: lessonId, summarySentAt: null }, data: { summarySentAt: now } });
  if (claimed.count === 0) return;

  const head = `<b>${escapeHtml(studentName(lesson.student))}</b> · ${lessonWhen(lesson.startsAt)}`;
  const text = problems.length
    ? [
        `⚠️ Запись неполная · ${head}`,
        "",
        ...problems.map((p) => `• ${p}`),
        "",
        "Недошедшие части остались в браузере преподавателя и уйдут сами, когда страница онлайн-уроков снова откроется на том же компьютере.",
      ].join("\n")
    : `✅ Запись полная · ${head}\nОтрезков: ${lesson.segments.length}, частей: ${parts}`;
  const chat = recordingsChat() ?? process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (chat) await tg("sendMessage", { chat_id: chat, text, parse_mode: "HTML", disable_web_page_preview: true });
}
