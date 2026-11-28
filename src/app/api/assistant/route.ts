import { z } from "zod";
import { answerQuestion, CHAT_DAILY_LIMIT, lessonTitles, usedToday } from "@/lib/ai/assistant";
import { geminiConfigured } from "@/lib/ai/gemini";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getLocale } from "@/i18n/server";
import { json, liveSchema, pageSchema } from "./shared";

export const dynamic = "force-dynamic";
// Gives the model time to answer on Vercel
export const maxDuration = 60;

const HISTORY = 40;

/** The student's recent conversation with the helper (questions, answers and tips). */
export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "STUDENT") return json({ error: "unauthorized" }, 401);
  const locale = await getLocale();

  const messages = (
    await prisma.assistantMessage.findMany({
      // Praise is shown on the page, not in the chat
      where: { userId: user.id, kind: { in: ["CHAT", "NUDGE"] } },
      orderBy: { createdAt: "desc" },
      take: HISTORY,
      select: { id: true, role: true, kind: true, text: true, lessonIds: true, createdAt: true },
    })
  ).reverse();
  const titles = await lessonTitles(user.id, locale, [...new Set(messages.flatMap((m) => m.lessonIds))]);

  return json({
    enabled: geminiConfigured(),
    left: Math.max(0, CHAT_DAILY_LIMIT - (await usedToday(user.id, "CHAT"))),
    messages: messages.map(({ lessonIds, ...m }) => ({
      ...m,
      lessons: lessonIds.filter((id) => titles.has(id)).map((id) => ({ id, title: titles.get(id)! })),
    })),
  });
}

const askSchema = z.object({
  question: z.string().trim().min(1).max(2000),
  page: pageSchema,
  live: liveSchema,
});

/** A question to the helper; returns the answer. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "STUDENT") return json({ error: "unauthorized" }, 401);
  if (!geminiConfigured()) return json({ error: "off" }, 503);

  const body = askSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return json({ error: "invalid" }, 400);

  const used = await usedToday(user.id, "CHAT");
  if (used >= CHAT_DAILY_LIMIT) return json({ error: "limit" }, 429);
  // One question at a time: a second click while the first answer is on its way is ignored
  const last = await prisma.assistantMessage.findFirst({
    where: { userId: user.id, role: "STUDENT" },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  if (last && Date.now() - last.createdAt.getTime() < 2_000) return json({ error: "slow-down" }, 429);

  try {
    const answer = await answerQuestion({ userId: user.id, locale: await getLocale(), page: body.data.page, question: body.data.question, live: body.data.live });
    return json({ answer, left: Math.max(0, CHAT_DAILY_LIMIT - used - 1) });
  } catch (error) {
    console.error("assistant answer failed", error);
    return json({ error: "busy" }, 503);
  }
}
