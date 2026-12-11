"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { isLocale } from "@/i18n/config";
import { prisma } from "@/lib/db";
import {
  LEAD_DIRECTIONS,
  LEAD_FORMATS,
  LEAD_TIMES,
  leadFromToken,
  leadToken,
  normalizeLeadPhone,
  notifyLeadDetails,
  saveLead,
  sendAdminTelegram,
  escapeTelegramHtml,
  tellAdminAboutFlood,
} from "@/lib/leads";
import { hitLimit, limitKey } from "@/lib/rate-limit-db";

export type LeadFormState =
  | { ok: true; token: string }
  | { ok: false; error: "required" | "phone" | "tooMany" | "network" }
  | undefined;

const text = (max: number) => z.string().trim().max(max).catch("");

const schema = z.object({
  name: z.string().trim().min(1).max(80),
  phone: z.string().trim().min(1).max(40),
  // The form asks only name and phone; a direction page passes its direction silently
  direction: z.enum(LEAD_DIRECTIONS).catch("UNKNOWN"),
  locale: z.string().optional(),
  utmSource: text(120),
  utmMedium: text(120),
  utmCampaign: text(200),
  utmContent: text(200),
  utmTerm: text(200),
  referrer: text(500),
});

// Kept in the database (every server instance counts together). Per IP: generous, because mobile operators put
// many subscribers behind one address; per phone: a few honest retries pass, a script filling the form does not. All requests together: a ceiling for a flood from many addresses;
// reaching it tells the admin chat once a day, and visitors are asked to write in Telegram instead.
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
// Phones on one mobile operator often share an address, so this is generous: it only stops a script
const MAX_PER_IP_HOUR = 30;
const MAX_PER_PHONE_DAY = 4;

/** A limit check that never costs a request: if the database can't count, the request goes through */
async function underLimit(key: string, max: number, windowMs: number) {
  return hitLimit(key, max, windowMs).catch((error) => {
    console.error("[lead] limit check failed", error instanceof Error ? error.message : error);
    return true;
  });
}
// Far above a busy ad day: only a flood of fake requests reaches it (the admin is told in Telegram)
const MAX_LEADS_PER_DAY = 1000;

/** Trial lesson request from the public page. Never creates an account: the teacher does that at the lesson. */
export async function submitLead(_prev: LeadFormState, formData: FormData): Promise<LeadFormState> {
  // The hidden "website" field is only ever filled by bots: pretend it worked
  if (formData.get("website")) return { ok: true, token: "" };

  // No tick box: the line under the button says that pressing it accepts the terms and the privacy policy
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: "required" };
  const input = parsed.data;

  const phone = normalizeLeadPhone(input.phone);
  if (!phone) return { ok: false, error: "phone" };

  // On Vercel the first x-forwarded-for address is set by Vercel itself, not by the visitor
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!(await underLimit(limitKey("lead-ip", ip), MAX_PER_IP_HOUR, HOUR))) return { ok: false, error: "tooMany" };
  if (!(await underLimit(limitKey("lead-phone", phone), MAX_PER_PHONE_DAY, DAY))) return { ok: false, error: "tooMany" };
  if (!(await underLimit("lead-all", MAX_LEADS_PER_DAY, DAY))) {
    await tellAdminAboutFlood(MAX_LEADS_PER_DAY).catch(() => {});
    return { ok: false, error: "tooMany" };
  }

  const request = {
    name: input.name,
    phone,
    forWhom: null,
    childAge: null,
    direction: input.direction,
    locale: isLocale(input.locale) ? input.locale : "uz",
    utm: {
      source: input.utmSource,
      medium: input.utmMedium,
      campaign: input.utmCampaign,
      content: input.utmContent,
      term: input.utmTerm,
    },
    referrer: input.referrer,
  };
  try {
    const { lead, repeat } = await saveLead(request);
    return { ok: true, token: leadToken(lead.id, repeat) };
  } catch (error) {
    // The database is down or overloaded: the request still reaches the admin, straight to Telegram, and the
    // visitor sees the usual thank-you (without the optional second step, which needs the saved row)
    console.error("[lead] not saved, sent to Telegram only", error instanceof Error ? error.message : error);
    const sent = await sendAdminTelegram(
      [
        "<b>Заявка на пробный урок (не сохранилась в базе — внесите вручную)</b>",
        "",
        `Имя: ${escapeTelegramHtml(request.name)}`,
        `Телефон: ${escapeTelegramHtml(request.phone)}`,
        `Направление: ${escapeTelegramHtml(request.direction)}`,
        `Язык: ${request.locale}`,
      ].join("\n"),
    ).catch(() => null);
    return sent ? { ok: true, token: "" } : { ok: false, error: "network" };
  }
}

export type LeadDetailsState = { ok: boolean } | undefined;

/**
 * Optional second step on the thank-you screen: group or individual, and a convenient time. After a repeat request
 * (same phone within a day) nothing is saved: the stored request stays as its first sender left it, and the
 * admin only gets the repeat's choice in Telegram.
 */
export async function addLeadDetails(_prev: LeadDetailsState, formData: FormData): Promise<LeadDetailsState> {
  const link = leadFromToken(String(formData.get("token") ?? ""));
  if (!link) return { ok: false };
  const format = z.enum(LEAD_FORMATS).safeParse(formData.get("format"));
  const times = formData.getAll("time").filter((v): v is (typeof LEAD_TIMES)[number] => LEAD_TIMES.includes(v as never));
  if (!format.success && times.length === 0) return { ok: false };
  const details = { ...(format.success && { format: format.data }), ...(times.length > 0 && { preferredTime: times.join(", ") }) };

  const lead = link.repeat
    ? await prisma.lead.findUnique({ where: { id: link.id } })
    : await prisma.lead.update({ where: { id: link.id }, data: details }).catch(() => null);
  if (!lead) return { ok: false };
  await notifyLeadDetails(link.repeat ? { ...lead, ...details } : lead, link.repeat).catch(() => {});
  return { ok: true };
}
