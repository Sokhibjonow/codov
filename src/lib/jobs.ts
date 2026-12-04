import { prisma } from "./db";

/**
 * Claims a background job: true for exactly one caller when the job last ran before `ranBefore`
 * (or never), and records `now` as its run. Two overlapping scheduler calls can't both run it: the claim is
 * one SQL statement. `now` must be the same clock `ranBefore` was computed from.
 */
export async function claimJob(name: string, ranBefore: Date, now = new Date()) {
  const rows = await prisma.$queryRaw<{ name: string }[]>`
    INSERT INTO "JobRun" ("name", "lastRunAt") VALUES (${name}, ${now})
    ON CONFLICT ("name") DO UPDATE SET "lastRunAt" = ${now}
    WHERE "JobRun"."lastRunAt" < ${ranBefore}
    RETURNING "name"`;
  return rows.length > 0;
}
