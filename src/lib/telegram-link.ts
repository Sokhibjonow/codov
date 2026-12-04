import { createHmac, timingSafeEqual } from "node:crypto";
import { BOT_LINK } from "./telegram";

// The personal link that ties a Telegram chat to a platform account: t.me/<bot>?start=link-<token>.
// The token is signed (no database row): the account id, when the link stops working, and a signature.
// Telegram allows 64 characters of [A-Za-z0-9_-] in a start payload; this one is about 50.

const PREFIX = "link-";
const LIFETIME_MS = 24 * 60 * 60 * 1000;

function signature(userId: string, expires: string) {
  return createHmac("sha256", process.env.SESSION_SECRET ?? "")
    .update(`telegram-link:${userId}:${expires}`)
    .digest("base64url")
    .slice(0, 16);
}

export function telegramLinkFor(userId: string, now = Date.now()) {
  const expires = Math.floor((now + LIFETIME_MS) / 1000).toString(36);
  return `${BOT_LINK}?start=${PREFIX}${userId}-${expires}-${signature(userId, expires)}`;
}

export const isLinkPayload = (payload: string) => payload.startsWith(PREFIX);

/** The account id from a /start payload, or null when the link is forged or too old. */
export function userIdFromLinkPayload(payload: string, now = Date.now()): string | null {
  const match = /^link-([a-z0-9]{10,40})-([a-z0-9]{1,10})-([\w-]{16})$/.exec(payload);
  if (!match) return null;
  const [, userId, expires, given] = match;
  if (parseInt(expires, 36) * 1000 < now) return null;
  const expected = Buffer.from(signature(userId, expires));
  const actual = Buffer.from(given);
  return expected.length === actual.length && timingSafeEqual(expected, actual) ? userId : null;
}
