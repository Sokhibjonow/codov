"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { isLocale } from "@/i18n/config";
import { prisma } from "@/lib/db";
import {
  LEAD_DIRECTIONS,
  LEAD_FORMATS,
  LEAD_TIMES,
  leadIdFromToken,
  leadToken,
  normalizeLeadPhone,
  notifyLeadDetails,
  saveLead,
} from "@/lib/leads";
import { checkRateLimit } from "@/lib/rate-limit";

export type LeadFormState =
  | { ok: true; token: string }
  | { ok: false; error: "required" | "consent" | "phone" | "age" | "tooMany" | "network" }
  | undefined;

const text = (max: number) => z.string().trim().max(max).catch("");

const schema = z.object({
  name: z.string().trim().min(1).max(80),
  phone: z.string().trim().min(1).max(40),
  forWhom: z.enum(["CHILD", "SELF"]),
  childAge: z.string().trim().max(3).optional(),
  direction: z.enum(LEAD_DIRECTIONS),
  locale: z.string().optional(),
  utmSource: text(120),
  utmMedium: text(120),
  utmCampaign: text(200),
  utmContent: text(200),
  utmTerm: text(200),
  referrer: text(500),
});

// Per IP and per phone: a few honest retries pass, a script filling the form does not
const MAX_PER_IP = 8;
const MAX_PER_PHONE = 4;

/** Trial lesson request from the public page. Never creates an account: the teacher does that at the lesson. */
export async function submitLead(_prev: LeadFormState, formData: FormData): Promise<LeadFormState> {
  // The hidden "website" field is only ever filled by bots: pretend it worked
  if (formData.get("website")) return { ok: true, token: "" };

  // No tick, no request: so every saved lead agreed to the privacy policy, at its createdAt
  if (formData.get("consent") !== "on") return { ok: false, error: "consent" };
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: "required" };
  const input = parsed.data;

  const phone = normalizeLeadPhone(input.phone);
  if (!phone) return { ok: false, error: "phone" };

  let childAge: number | null = null;
  if (input.forWhom === "CHILD") {
    childAge = Number(input.childAge);
    if (!Number.isInteger(childAge) || childAge < 4 || childAge > 18) return { ok: false, error: "age" };
  }

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!checkRateLimit(`lead:ip:${ip}`, MAX_PER_IP) || !checkRateLimit(`lead:phone:${phone}`, MAX_PER_PHONE)) {
    return { ok: false, error: "tooMany" };
  }

  const lead = await saveLead({
    name: input.name,
    phone,
    forWhom: input.forWhom,
    childAge,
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
  });
  return { ok: true, token: leadToken(lead.id) };
}

export type LeadDetailsState = { ok: boolean } | undefined;

/** Optional second step on the thank-you screen: group or individual, and a convenient time. */
export async function addLeadDetails(_prev: LeadDetailsState, formData: FormData): Promise<LeadDetailsState> {
  const id = leadIdFromToken(String(formData.get("token") ?? ""));
  if (!id) return { ok: false };
  const format = z.enum(LEAD_FORMATS).safeParse(formData.get("format"));
  const times = formData.getAll("time").filter((v): v is (typeof LEAD_TIMES)[number] => LEAD_TIMES.includes(v as never));
  if (!format.success && times.length === 0) return { ok: false };

  const lead = await prisma.lead
    .update({
      where: { id },
      data: { ...(format.success && { format: format.data }), ...(times.length > 0 && { preferredTime: times.join(", ") }) },
    })
    .catch(() => null);
  if (!lead) return { ok: false };
  await notifyLeadDetails(lead).catch(() => {});
  return { ok: true };
}
