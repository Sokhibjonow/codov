import { prisma } from "./db";

/**
 * Claims a background job: true for exactly one caller when the job last ran before `ranBefore`
 * (or never). Two overlapping scheduler calls can't both run it: the claim is one SQL statement.
 */
export async function claimJob(name: string, ranBefore: Date) {
  const rows = await prisma.$queryRaw<{ name: string }[]>`
    INSERT INTO "JobRun" ("name", "lastRunAt") VALUES (${name}, now())
    ON CONFLICT ("name") DO UPDATE SET "lastRunAt" = now()
    WHERE "JobRun"."lastRunAt" < ${ranBefore}
    RETURNING "name"`;
  return rows.length > 0;
}
