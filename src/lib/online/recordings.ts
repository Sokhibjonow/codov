import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { isLocale, type Locale } from "@/i18n/config";
import { prisma } from "../db";
import { copyToChat, tg } from "../telegram";
import { escapeHtml, forgetChat } from "../telegram-notify";
import { closesAt, tashkentClock } from "./schedule";

// Recordings of online lessons: the teacher's browser records MP4 parts (kept only in the tab's memory
// until Telegram has them) and uploads each one through the Cloudflare relay
// (deploy/cloudflare/recording-relay) to the private Telegram channel. The video never passes through
// this server or its database; here are only the tickets that let the relay accept a part, and the
// delivery status (Telegram message id) used for captions and the end-of-lesson summary.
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
  /** nonce: the relay spends it at /api/online/relay-claim, so the ticket works once */
  n: string;
};

const relayMac = (text: string) => createHmac("sha256", process.env.RECORDING_RELAY_SECRET ?? "").update(text).digest("base64url");

function sameText(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function signTicket(ticket: Ticket) {
  const body = Buffer.from(JSON.stringify(ticket)).toString("base64url");
  return `${body}.${relayMac(body)}`;
}

/** The relay's request to spend a ticket: signed with the shared secret (nobody else can spend one). */
export function relayClaimValid(nonce: string, mac: string) {
  return relayConfigured() && sameText(mac, relayMac(`claim:${nonce}`));
}

/** The relay's proof that this part went to Telegram as this message (the browser only passes it on). */
export function relayProofValid(partId: string, messageId: number, proof: string) {
  return relayConfigured() && sameText(proof, relayMac(`sent:${partId}:${messageId}`));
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
    n: randomBytes(16).toString("hex"),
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
  const copies = problems.length ? null : await studentCopies(lessonId);
  const text = problems.length
    ? [
        `⚠️ Запись неполная · ${head}`,
        "",
        ...problems.map((p) => `• ${p}`),
        "",
        "Запись хранится только во вкладке преподавателя: если вкладку закрыли до отправки, недошедшие части потеряны. Если вкладка ещё открыта, они уйдут сами.",
        "Ученику неполная запись не отправляется: перешлите ему нужные части сами.",
      ].join("\n")
    : [
        `✅ Запись полная · ${head}`,
        `Отрезков: ${lesson.segments.length}, частей: ${parts}`,
        copies?.note ?? "",
      ]
        .filter(Boolean)
        .join("\n");
  const chat = recordingsChat() ?? process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (chat) await tg("sendMessage", { chat_id: chat, text, parse_mode: "HTML", disable_web_page_preview: true });
  if (copies?.send) await copies.send();
}

const STUDENT_CAPTION: Record<Locale, (c: { when: string; topic: string | null; segment: number; part: number; total: number }) => string> = {
  uz: (c) =>
    [
      `🎥 <b>Yangi mavzu tushuntirishi</b> · ${c.when}`,
      c.topic ? `Mavzu: ${escapeHtml(c.topic)}` : "",
      `${c.segment}-bo‘lak · ${c.part}/${c.total}-qism`,
    ]
      .filter(Boolean)
      .join("\n"),
  ru: (c) =>
    [`🎥 <b>Объяснение новой темы</b> · ${c.when}`, c.topic ? `Тема: ${escapeHtml(c.topic)}` : "", `Отрезок ${c.segment} · часть ${c.part} из ${c.total}`]
      .filter(Boolean)
      .join("\n"),
};

/**
 * The complete recording goes to the student and their parents who linked Telegram: every part is copied
 * from the channel (copyMessage, the file is not uploaded again), with a caption in the person's language.
 * Claimed by studentSentAt first, so nobody gets it twice. Returns the line for the channel's summary and
 * the sending itself, which runs after the summary.
 */
async function studentCopies(lessonId: string, now = new Date()) {
  const lesson = await prisma.onlineLesson.findUniqueOrThrow({
    where: { id: lessonId },
    include: {
      segments: { orderBy: { number: "asc" }, include: { parts: { orderBy: { number: "asc" } } } },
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
  if (!lesson.sendToStudent) return { note: "Ученику не отправлено: в карточке урока отправка выключена." };
  const channel = recordingsChat();
  if (!channel) return { note: "Ученику не отправлено: не задан TELEGRAM_RECORDINGS_CHAT_ID." };

  const people = [lesson.student, ...lesson.student.parents.map((p) => p.parent)].filter((p) => p.isActive && p.telegramChatId);
  const chats = new Map<string, Locale>();
  for (const person of people) if (!chats.has(person.telegramChatId!)) chats.set(person.telegramChatId!, isLocale(person.locale) ? person.locale : "uz");
  if (chats.size === 0) return { note: "Ученику не отправлено: ни ученик, ни родители не подключили Telegram." };

  const claimed = await prisma.onlineLesson.updateMany({ where: { id: lessonId, studentSentAt: null }, data: { studentSentAt: now } });
  if (claimed.count === 0) return null;

  const when = `${DAY.format(lesson.startsAt)}, ${tashkentClock(lesson.startsAt)}`;
  const send = async () => {
    chat: for (const [chatId, locale] of chats) {
      for (const segment of lesson.segments) {
        for (const part of segment.parts) {
          if (!part.telegramMessageId) continue;
          const caption = STUDENT_CAPTION[locale]({ when, topic: segment.topic, segment: segment.number, part: part.number, total: segment.partsTotal ?? part.number });
          const result = await copyToChat(chatId, channel, part.telegramMessageId, caption);
          if (result === "blocked") {
            await forgetChat(chatId);
            continue chat;
          }
        }
      }
    }
  };
  return { note: `Ученику и родителям с Telegram: копии уходят (чатов: ${chats.size}).`, send };
}
