import { claimJob } from "../jobs";
import { sendAdminTelegram } from "../leads";
import { countHits, hitLimit, limitKey } from "../rate-limit-db";
import { CHAT_DAILY_LIMIT, NUDGE_DAILY_LIMIT, startOfToday } from "./assistant";

// Codic's limits, kept in the database (RateLimitHit) so every server instance counts together. A place in a
// limit is taken BEFORE Gemini is called, and the taking is atomic (insert, then count): many requests at the
// same moment can't all pass on one free place, and a tip the model decided not to give still counts. Over all
// students together there is a daily ceiling, so one student (or a bug) can't spend the whole Gemini quota and
// stop the AI review for everyone; reaching it tells the admin chat once a day.

/** Codic calls a day, all students together (questions, tips and praise) */
export const CODIC_DAILY_CEILING = 1000;
/** The shortest pause between two questions of one student, and between two unasked tips */
const CHAT_GAP_MS = 2_000;
const NUDGE_GAP_MS = 2 * 60_000;
/** «Passed» signals (praise) per task a day: shown at most twice ever, but each try is a Gemini call */
const PRAISE_TRIES_PER_TASK_DAY = 4;

const sinceToday = () => Date.now() - startOfToday().getTime();
const chatKey = (userId: string) => limitKey("codic-chat", userId);

export type CodicRefusal = "slow-down" | "limit" | "ceiling";

async function underCeiling() {
  if (await hitLimit("codic-all", CODIC_DAILY_CEILING, sinceToday())) return true;
  if (await claimJob("codic-ceiling-alert", startOfToday())) {
    await sendAdminTelegram(
      `⚠️ <b>Codic: дневной потолок</b>\nСегодня уже ${CODIC_DAILY_CEILING} обращений к Gemini от всех учеников. До полуночи Codic не отвечает; AI-проверка работ идёт как обычно.`,
    ).catch(() => {});
  }
  return false;
}

/** Takes a place for one question; null when it may go to Gemini, else why not. */
export async function reserveChat(userId: string): Promise<CodicRefusal | null> {
  if (!(await hitLimit(limitKey("codic-chat-gap", userId), 1, CHAT_GAP_MS))) return "slow-down";
  if (!(await hitLimit(chatKey(userId), CHAT_DAILY_LIMIT, sinceToday()))) return "limit";
  return (await underCeiling()) ? null : "ceiling";
}

/** Questions taken today (asked, also those that failed), for «questions left» */
export function chatTakenToday(userId: string) {
  return countHits(chatKey(userId), sinceToday());
}

/** Takes a place for one unasked tip or praise; false: no call to Gemini this time. */
export async function reserveNudge(userId: string, page: string, praise: boolean) {
  if (praise) {
    if (!(await hitLimit(limitKey("codic-praise", `${userId}:${page}`), PRAISE_TRIES_PER_TASK_DAY, sinceToday()))) return false;
  } else {
    if (!(await hitLimit(limitKey("codic-nudge-gap", userId), 1, NUDGE_GAP_MS))) return false;
    if (!(await hitLimit(limitKey("codic-nudge", userId), NUDGE_DAILY_LIMIT, sinceToday()))) return false;
  }
  return underCeiling();
}
