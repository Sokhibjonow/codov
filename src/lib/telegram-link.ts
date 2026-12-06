import { createHmac, timingSafeEqual } from "node:crypto";
import { SITE_URL } from "./site";
import { BOT_LINK } from "./telegram";

// The personal link that ties a Telegram chat to a platform account: t.me/<bot>?start=link-<token>.
// The token is signed (no database row): the account id, when the link stops working, and a signature.
// Telegram allows 64 characters of [A-Za-z0-9_-] in a start payload; this one is about 50.
//
// A second kind, t.me/<bot>?start=par-<token>, is the teacher's invitation for a parent: pressing Start
// creates the parent's account tied to that child (see the webhook). It carries the child's id.

const PREFIX = "link-";
// Short and spent on use (JobRun `telegram-link:<signature>`): a link seen on a screen or in the browser
// history can't be used later to move someone's account to another chat. The page mints a fresh one on each visit.
const LIFETIME_MS = 60 * 60 * 1000;
const PARENT_PREFIX = "par-";
const PARENT_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
const LOGIN_LIFETIME_MS = 15 * 60 * 1000;

function signature(userId: string, expires: string, purpose = "telegram-link") {
  return createHmac("sha256", process.env.SESSION_SECRET ?? "")
    .update(`${purpose}:${userId}:${expires}`)
    .digest("base64url")
    .slice(0, 16);
}

function verify(payload: string, prefix: string, purpose: string, now: number) {
  const match = new RegExp(`^${prefix}([a-z0-9]{10,40})-([a-z0-9]{1,10})-([\\w-]{16})$`).exec(payload);
  if (!match) return null;
  const [, id, expires, given] = match;
  if (parseInt(expires, 36) * 1000 < now) return null;
  const expected = Buffer.from(signature(id, expires, purpose));
  const actual = Buffer.from(given);
  return expected.length === actual.length && timingSafeEqual(expected, actual) ? { id, signature: given } : null;
}

export function telegramLinkFor(userId: string, now = Date.now()) {
  const expires = Math.floor((now + LIFETIME_MS) / 1000).toString(36);
  return `${BOT_LINK}?start=${PREFIX}${userId}-${expires}-${signature(userId, expires)}`;
}

export const isLinkPayload = (payload: string) => payload.startsWith(PREFIX);

/** The account id and the link's signature (used to spend the link once), or null when forged or too old. */
export function linkFromPayload(payload: string, now = Date.now()): { userId: string; signature: string } | null {
  const found = verify(payload, PREFIX, "telegram-link", now);
  return found ? { userId: found.id, signature: found.signature } : null;
}

export const linkJob = (signature: string) => `telegram-link:${signature}`;

/** The teacher's invitation for a parent of this student; works for 7 days, once. */
export function parentInviteFor(childId: string, now = Date.now()) {
  const expires = Math.floor((now + PARENT_LIFETIME_MS) / 1000).toString(36);
  return `${BOT_LINK}?start=${PARENT_PREFIX}${childId}-${expires}-${signature(childId, expires, "parent-invite")}`;
}

export const isParentInvitePayload = (payload: string) => payload.startsWith(PARENT_PREFIX);

/** The child's id and the link's signature (used to spend the link once), or null when forged or too old. */
export function parentInviteFromPayload(payload: string, now = Date.now()): { childId: string; signature: string } | null {
  const found = verify(payload, PARENT_PREFIX, "parent-invite", now);
  return found ? { childId: found.id, signature: found.signature } : null;
}

// A sign-in link the bot sends to a parent instead of a password: /login/telegram/<token>. The parent sets
// their own password there and is signed in. 15 minutes; spent on use (JobRun `login-link:<signature>`).
// A new one: /kirish in the bot, from the chat linked to the account.

export function loginLinkFor(userId: string, now = Date.now()) {
  const expires = Math.floor((now + LOGIN_LIFETIME_MS) / 1000).toString(36);
  return `${SITE_URL}/login/telegram/${userId}-${expires}-${signature(userId, expires, "login-link")}`;
}

/** The account id and the link's signature, or null when the token is forged or older than 15 minutes. */
export function loginLinkFromToken(token: string, now = Date.now()): { userId: string; signature: string } | null {
  const found = verify(token, "", "login-link", now);
  return found ? { userId: found.id, signature: found.signature } : null;
}

export const loginLinkJob = (signature: string) => `login-link:${signature}`;
