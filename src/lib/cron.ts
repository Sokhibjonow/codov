import type { NextRequest } from "next/server";

/**
 * The outside scheduler (cron-job.org) sends "Authorization: Bearer <CRON_SECRET>".
 * Spaces around a pasted key (in Vercel or in the scheduler) must not lock the jobs out.
 */
export function cronAuthorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  const given = request.headers.get("authorization")?.trim().replace(/^bearer\s+/i, "").trim();
  return Boolean(secret) && given === secret;
}
