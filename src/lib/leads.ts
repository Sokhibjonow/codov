import { createHmac, timingSafeEqual } from "node:crypto";
import type { Lead, LeadDirection, LeadFor, Locale } from "@/generated/prisma/client";
import { prisma } from "./db";
import { notify } from "./notifications";
import { formatPhone } from "./phone";
import { tg } from "./telegram";

// Trial lesson requests: saving, repeat detection, the Telegram message to the admin.

export const LEAD_DIRECTIONS = ["KIDS", "CODE", "AI", "OFFICE", "UNKNOWN"] as const satisfies readonly LeadDirection[];
export const LEAD_STATUSES = ["NEW", "CONTACTED", "BOOKED", "CAME", "PAID", "REJECTED"] as const;
export const LEAD_FORMATS = ["GROUP", "INDIVIDUAL"] as const;
export const LEAD_TIMES = ["morning", "day", "evening", "late", "weekend"] as const;

/** A repeat request within this window updates the existing one instead of creating a new row. */
const REPEAT_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Uzbek mobile number in any common spelling → +998XXXXXXXXX; null for anything else.
 * "90 123 45 67", "+998901234567" and "998 90 123-45-67" are the same number.
 */
export function normalizeLeadPhone(input: string) {
  let digits = input.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("998")) digits = digits.slice(3);
  if (digits.length !== 9) return null;
  return `+998${digits}`;
}

// The thank-you screen may add format and time to the request it just created, and nothing else:
// it gets a signature of the lead id instead of a session.
function secret() {
  return process.env.SESSION_SECRET ?? "";
}
export function leadToken(leadId: string) {
  return `${leadId}.${createHmac("sha256", secret()).update(`lead:${leadId}`).digest("base64url")}`;
}
export function leadIdFromToken(token: string) {
  const [id, signature] = token.split(".");
  if (!id || !signature) return null;
  const expected = createHmac("sha256", secret()).update(`lead:${id}`).digest();
  const given = Buffer.from(signature, "base64url");
  return given.length === expected.length && timingSafeEqual(given, expected) ? id : null;
}

export type LeadInput = {
  name: string;
  phone: string;
  forWhom: LeadFor;
  childAge: number | null;
  direction: LeadDirection;
  locale: Locale;
  utm: { source: string; medium: string; campaign: string; content: string; term: string };
  referrer: string;
};

/** Saves the request (or refreshes the same phone's request from the last 24 hours) and tells the admin. */
export async function saveLead(input: LeadInput) {
  const recent = await prisma.lead.findFirst({
    where: { phone: input.phone, createdAt: { gte: new Date(Date.now() - REPEAT_WINDOW_MS) } },
    orderBy: { createdAt: "desc" },
  });
  const data = {
    name: input.name,
    forWhom: input.forWhom,
    childAge: input.childAge,
    direction: input.direction,
    locale: input.locale,
    source: "site",
    utmSource: input.utm.source,
    utmMedium: input.utm.medium,
    utmCampaign: input.utm.campaign,
    utmContent: input.utm.content,
    utmTerm: input.utm.term,
    referrer: input.referrer,
  };
  const lead = recent
    ? await prisma.lead.update({ where: { id: recent.id }, data: { ...data, isRepeat: true } })
    : await prisma.lead.create({ data: { ...data, phone: input.phone } });

  // A Telegram or notification failure must never cost us the request
  await Promise.allSettled([notifyLeadTelegram(lead), notifyAdmins(lead)]);
  return lead;
}

async function notifyAdmins(lead: Lead) {
  const admins = await prisma.user.findMany({ where: { role: "ADMIN", isActive: true }, select: { id: true } });
  await notify(admins.map((a) => a.id), "lead.new", { leadId: lead.id, name: lead.name, phone: lead.phone });
}

const DIRECTION_LABEL: Record<LeadDirection, string> = {
  KIDS: "Codov Kids",
  CODE: "Codov Code",
  AI: "Codov AI",
  OFFICE: "Codov Office",
  UNKNOWN: "Пока не знает",
};

const TIME_LABEL: Record<(typeof LEAD_TIMES)[number], string> = {
  morning: "утро (8–12)",
  day: "день (12–16)",
  evening: "вечер (16–20)",
  late: "поздно вечером (20–24)",
  weekend: "выходные",
};

/** Text typed by visitors, safe inside Telegram HTML messages */
export const escapeTelegramHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escape = escapeTelegramHtml;

/** One-tap links for the admin: call, or open the chat with the number in Telegram. */
export function leadContactLinks(phone: string) {
  return `<a href="tel:${phone}">Позвонить</a> · <a href="https://t.me/${phone}">Написать в Telegram</a>`;
}

/** The admin's Telegram chat (TELEGRAM_ADMIN_CHAT_ID); null when it is not configured. */
export async function sendAdminTelegram(html: string) {
  const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (!chatId || !process.env.TELEGRAM_BOT_TOKEN) return null;
  return tg("sendMessage", { chat_id: chatId, text: html, parse_mode: "HTML", disable_web_page_preview: true });
}

/** New request → admin's Telegram. No passwords or other secrets ever go into this message. */
export async function notifyLeadTelegram(lead: Lead) {
  const source = [lead.utmSource, lead.utmMedium, lead.utmCampaign, lead.utmContent].filter(Boolean).join(" / ");
  const lines = [
    `<b>${lead.isRepeat ? "Повторная заявка" : "Новая заявка"} на пробный урок</b>`,
    "",
    `Имя: ${escape(lead.name)}`,
    `Телефон: ${formatPhone(lead.phone)}`,
    `Для кого: ${lead.forWhom === "CHILD" ? `ребёнок${lead.childAge ? `, ${lead.childAge} лет` : ""}` : "для себя"}`,
    `Направление: ${lead.direction ? DIRECTION_LABEL[lead.direction] : "—"}`,
    `Источник: ${escape(source || lead.referrer || "прямой заход")}`,
    `Язык: ${lead.locale ?? "—"}`,
    "",
    leadContactLinks(lead.phone),
  ];
  await sendAdminTelegram(lines.join("\n"));
}

/** Format and time picked on the thank-you screen go to the same chat as a short follow-up. */
export async function notifyLeadDetails(lead: Lead) {
  const format = lead.format === "GROUP" ? "в группе" : lead.format === "INDIVIDUAL" ? "индивидуально" : "—";
  // Stored as keys ("morning, late"): the admin reads words, not keys
  const time = lead.preferredTime
    ? lead.preferredTime
        .split(", ")
        .map((key) => TIME_LABEL[key as keyof typeof TIME_LABEL] ?? key)
        .join(", ")
    : "—";
  await sendAdminTelegram(
    `<b>${escape(lead.name)}</b> (${formatPhone(lead.phone)}) уточнил(а): формат ${format}, время ${escape(time)}.`,
  );
}
