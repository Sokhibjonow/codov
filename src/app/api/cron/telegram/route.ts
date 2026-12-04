import { NextResponse, type NextRequest } from "next/server";
import { cronAuthorized } from "@/lib/cron";
import { runTelegramJobs } from "@/lib/telegram-jobs";

// Telegram on a clock: hourly deadline reminders and the Sunday 19:00 weekly reports.
// Called every 5–10 minutes by the outside scheduler (cron-job.org) with
// "Authorization: Bearer <CRON_SECRET>", like /api/cron/leads. Calling it more often, or twice at once,
// never sends anything twice: each job and each person is claimed in the database before sending.

// The weekly reports go out in batches; this is how long one call may keep sending
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  if (!cronAuthorized(request)) return NextResponse.json({ ok: false }, { status: 401 });
  const result = await runTelegramJobs();
  return NextResponse.json({ ok: true, ...result });
}
