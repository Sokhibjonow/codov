import { z } from "zod";
import { NUDGE_DAILY_LIMIT, usedToday, writeNudge } from "@/lib/ai/assistant";
import { geminiConfigured } from "@/lib/ai/gemini";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getLocale } from "@/i18n/server";
import { json, liveSchema, pageSchema } from "../shared";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** The shortest pause between two unasked tips, whatever the page asks for */
const MIN_GAP_MS = 2 * 60_000;

const nudgeSchema = z.object({
  signal: z.enum(["stuck", "error", "slow", "passed"]),
  page: pageSchema,
  live: liveSchema,
});

/** The editor noticed the student may need a tip (or deserves praise): the helper writes one, or nothing. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "STUDENT") return json({ error: "unauthorized" }, 401);
  if (!geminiConfigured()) return json({ nudge: null });

  const body = nudgeSchema.safeParse(await request.json().catch(() => null));
  if (!body.success || !body.data.live) return json({ error: "invalid" }, 400);

  if ((await usedToday(user.id, "NUDGE")) >= NUDGE_DAILY_LIMIT) return json({ nudge: null });
  const last = await prisma.assistantMessage.findFirst({
    where: { userId: user.id, kind: "NUDGE" },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  // Praise for passing every check may follow a tip right away
  if (body.data.signal !== "passed" && last && Date.now() - last.createdAt.getTime() < MIN_GAP_MS) return json({ nudge: null });

  try {
    const nudge = await writeNudge({ userId: user.id, locale: await getLocale(), page: body.data.page, signal: body.data.signal, live: body.data.live });
    return json({ nudge });
  } catch (error) {
    console.error("assistant nudge failed", error);
    return json({ nudge: null });
  }
}
