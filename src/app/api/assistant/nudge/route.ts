import { z } from "zod";
import { NUDGE_DAILY_LIMIT, NUDGES_PER_TASK, parsePage, usedToday, writeNudge } from "@/lib/ai/assistant";
import { reserveNudge } from "@/lib/ai/assistant-limits";
import { geminiConfigured } from "@/lib/ai/gemini";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getLocale } from "@/i18n/server";
import { json, liveSchema, pageSchema } from "../shared";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Praise for one task: once, and once more if the student comes back and passes again later */
const PRAISE_PER_TASK = 2;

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

  const { assignmentId } = parsePage(body.data.page);
  if (!assignmentId) return json({ error: "invalid" }, 400);
  const page = `/student/assignments/${assignmentId}`;

  if (body.data.signal === "passed") {
    const praised = await prisma.assistantMessage.count({ where: { userId: user.id, kind: "PRAISE", page } });
    if (praised >= PRAISE_PER_TASK) return json({ nudge: null });
  } else {
    const [today, onTask] = await Promise.all([
      usedToday(user.id, "NUDGE"),
      prisma.assistantMessage.count({ where: { userId: user.id, kind: "NUDGE", page } }),
    ]);
    if (today >= NUDGE_DAILY_LIMIT || onTask >= NUDGES_PER_TASK) return json({ nudge: null });
  }
  // Every call to Gemini takes a place first, also one that ends with «no tip needed» (see assistant-limits):
  // the pause between tips, the tips a day, praise tries per task and the ceiling for all students
  if (!(await reserveNudge(user.id, page, body.data.signal === "passed"))) return json({ nudge: null });

  try {
    const nudge = await writeNudge({ userId: user.id, locale: await getLocale(), page, signal: body.data.signal, live: body.data.live });
    return json({ nudge });
  } catch (error) {
    console.error("assistant nudge failed", error);
    return json({ nudge: null });
  }
}
