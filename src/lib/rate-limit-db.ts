import { createHmac } from "node:crypto";
import { prisma } from "./db";

// Limits that must hold across every server instance (on Vercel each instance has its own memory, so the
// in-memory limiter in rate-limit.ts counts per instance). One row per counted attempt in RateLimitHit.

const KEEP_MS = 2 * 24 * 60 * 60 * 1000;

/**
 * A keyed hash for a limit key: the same IP or phone gives the same value, but the table never holds the IP or
 * the number itself, and without SESSION_SECRET the value can't be turned back into one.
 */
export function limitKey(kind: string, value: string) {
  const hash = createHmac("sha256", process.env.SESSION_SECRET ?? "").update(`${kind}:${value}`).digest("base64url").slice(0, 32);
  return `${kind}:${hash}`;
}

/**
 * Counts this attempt and says whether it is within `max` attempts in the last `windowMs`. The attempt is written
 * first and counted with the others, so two requests at the same moment can't both slip through on one free place
 * (an over-limit attempt still counts: a script that keeps going stays blocked).
 */
export async function hitLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  await prisma.rateLimitHit.create({ data: { key } });
  const count = await prisma.rateLimitHit.count({ where: { key, createdAt: { gt: new Date(now - windowMs) } } });
  // Old rows go now and then, not on every request
  if (Math.random() < 0.05) await prisma.rateLimitHit.deleteMany({ where: { createdAt: { lt: new Date(now - KEEP_MS) } } }).catch(() => {});
  return count <= max;
}

/**
 * As hitLimit, but also gives the row: an attempt that turns out fine (a correct password) can be taken back with
 * forgetAttempts, so only failures are left counted.
 */
export async function takeAttempt(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const row = await prisma.rateLimitHit.create({ data: { key }, select: { id: true } });
  const count = await prisma.rateLimitHit.count({ where: { key, createdAt: { gt: new Date(now - windowMs) } } });
  return { ok: count <= max, id: row.id };
}

/** Takes back attempts made by takeAttempt (only these rows: the counter of a limit, no user data). */
export async function forgetAttempts(ids: string[]) {
  await prisma.rateLimitHit.deleteMany({ where: { id: { in: ids } } });
}

/** How many attempts `key` has in the last `windowMs` (without counting one more). */
export function countHits(key: string, windowMs: number) {
  return prisma.rateLimitHit.count({ where: { key, createdAt: { gt: new Date(Date.now() - windowMs) } } });
}
