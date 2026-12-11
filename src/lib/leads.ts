import { createHmac, timingSafeEqual } from "node:crypto";
import type { Lead, LeadDirection, LeadFor, Locale } from "@/generated/prisma/client";
import { prisma } from "./db";
import { claimJob } from "./jobs";
import { notify } from "./notifications";
import { formatPhone } from "./phone";
import { tg } from "./telegram";

// Trial lesson requests: saving, repeat detection, the Telegram message to the admin.

export const LEAD_DIRECTIONS = ["KIDS", "CODE", "AI", "OFFICE", "UNKNOWN"] as const satisfies readonly LeadDirection[];
export const LEAD_STATUSES = ["NEW", "CONTACTED", "BOOKED", "CAME", "PAID", "REJECTED"] as const;
export const LEAD_FORMATS = ["GROUP", "INDIVIDUAL"] as const;
export const LEAD_TIMES = ["morning", "day", "evening", "late", "weekend"] as const;

/**
 * A repeat request (same phone) within this window doesn't create a new row and doesn't change the stored one:
 * anyone can type someone's number, so a repeat must not rewrite the name or direction the first sender gave.
 * It marks the request as repeated and goes to the admin's Telegram with what was sent this time.
 */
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
// A repeat gets its own kind of token (r-<id>): its details go to Telegram only, never into the stored request.
const tokenPurpose = (leadId: string, repeat: boolean) => `${repeat ? "lead-repeat" : "lead"}:${leadId}`;
export function leadToken(leadId: string, repeat = false) {
  return `${repeat ? "r-" : ""}${leadId}.${createHmac("sha256", secret()).update(tokenPurpose(leadId, repeat)).digest("base64url")}`;
}
export function leadFromToken(token: string): { id: string; repeat: boolean } | null {
  const [head, signature] = token.split(".");
  if (!head || !signature) return null;
  const repeat = head.startsWith("r-");
  const id = repeat ? head.slice(2) : head;
  const expected = createHmac("sha256", secret()).update(tokenPurpose(id, repeat)).digest();
  const given = Buffer.from(signature, "base64url");
  return id && given.length === expected.length && timingSafeEqual(given, expected) ? { id, repeat } : null;
}

export type LeadInput = {
  name: string;
  phone: string;
  forWhom: LeadFor | null;
  childAge: number | null;
  direction: LeadDirection;
  locale: Locale;
  utm: { source: string; medium: string; campaign: string; content: string; term: string };
  referrer: string;
};

/** Saves the request (or marks the same phone's request from the last 24 hours as repeated) and tells the admin. */
export async function saveLead(input: LeadInput): Promise<{ lead: Lead; repeat: boolean }> {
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
  if (recent) {
    // updatedAt is the time of the latest repeat (shown on the badge in /admin/leads)
    const lead = await prisma.lead.update({ where: { id: recent.id }, data: { isRepeat: true } });
    await Promise.allSettled([notifyRepeatTelegram(lead, { ...data, phone: input.phone }), notifyAdmins(lead)]);
    return { lead, repeat: true };
  }
  const lead = await prisma.lead.create({ data: { ...data, phone: input.phone } });
  // A Telegram or notification failure must never cost us the request
  await Promise.allSettled([notifyLeadTelegram(lead), notifyAdmins(lead)]);
  return { lead, repeat: false };
}

/** The daily ceiling of requests is reached: the admin chat hears it once a day. */
export async function tellAdminAboutFlood(max: number) {
  if (!(await claimJob("lead-flood-alert", new Date(Date.now() - REPEAT_WINDOW_MS)))) return;
  await sendAdminTelegram(
    `⚠️ <b>Много заявок</b>: за сутки их уже ${max}. Новые заявки с сайта не принимаются, пока счётчик за последние ` +
      `24 часа не станет меньше; посетители видят просьбу написать в Telegram.\nПроверьте /admin/leads: если это спам, ` +
      `напишите разработчику.`,
  );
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
    lead.forWhom && `Для кого: ${lead.forWhom === "CHILD" ? `ребёнок${lead.childAge ? `, ${lead.childAge} лет` : ""}` : "для себя"}`,
    `Направление: ${lead.direction ? DIRECTION_LABEL[lead.direction] : "—"}`,
    `Источник: ${escape(source || lead.referrer || "прямой заход")}`,
    `Язык: ${lead.locale ?? "—"}`,
    "",
    leadContactLinks(lead.phone),
  ].filter((line) => typeof line === "string");
  await sendAdminTelegram(lines.join("\n"));
}

/**
 * A repeat of a request from the last 24 hours: the stored request is unchanged; the admin sees what came this
 * time, so a real correction (a typo in the name) is not lost.
 */
async function notifyRepeatTelegram(lead: Lead, sent: Pick<Lead, "name" | "phone" | "forWhom" | "childAge" | "direction">) {
  const changed = [
    sent.name !== lead.name && `имя «${escape(sent.name)}»`,
    sent.direction !== lead.direction && `направление ${sent.direction ? DIRECTION_LABEL[sent.direction] : "—"}`,
    (sent.forWhom !== lead.forWhom || sent.childAge !== lead.childAge) &&
      `для кого: ${sent.forWhom === "CHILD" ? `ребёнок${sent.childAge ? `, ${sent.childAge} лет` : ""}` : "для себя"}`,
  ].filter(Boolean);
  await sendAdminTelegram(
    [
      `<b>Повторная заявка</b> с номера ${formatPhone(lead.phone)} (первая — ${escape(lead.name)}).`,
      changed.length ? `В этот раз указано другое: ${changed.join(", ")}. В заявке оставлено первое.` : "Данные те же.",
      "",
      leadContactLinks(lead.phone),
    ].join("\n"),
  );
}

/** Format and time picked on the thank-you screen go to the same chat as a short follow-up. */
export async function notifyLeadDetails(lead: Lead, repeat = false) {
  const format = lead.format === "GROUP" ? "в группе" : lead.format === "INDIVIDUAL" ? "индивидуально" : "—";
  // Stored as keys ("morning, late"): the admin reads words, not keys
  const time = lead.preferredTime
    ? lead.preferredTime
        .split(", ")
        .map((key) => TIME_LABEL[key as keyof typeof TIME_LABEL] ?? key)
        .join(", ")
    : "—";
  await sendAdminTelegram(
    `<b>${escape(lead.name)}</b> (${formatPhone(lead.phone)}) уточнил(а)${repeat ? " в повторной заявке (в заявку не записано)" : ""}: ` +
      `формат ${format}, время ${escape(time)}.`,
  );
}
