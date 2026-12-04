import { NextResponse, type NextRequest } from "next/server";
import { cronAuthorized } from "@/lib/cron";
import { runOnlineJobs } from "@/lib/online/jobs";
import { runTelegramJobs } from "@/lib/telegram-jobs";

// Telegram on a clock: hourly deadline reminders and the Sunday 19:00 weekly reports, plus the online
// lessons (next week's lessons, closing rooms, reminders 10 minutes before, recording summaries).
// Called every 5–10 minutes by the outside scheduler (cron-job.org) with
// "Authorization: Bearer <CRON_SECRET>", like /api/cron/leads. Calling it more often, or twice at once,
// never sends anything twice: each job and each person is claimed in the database before sending.

// The weekly reports go out in batches; this is how long one call may keep sending
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  if (!cronAuthorized(request)) return NextResponse.json({ ok: false }, { status: 401 });
  // Online lessons first: making next week's lessons and closing rooms don't depend on Telegram
  const online = await runOnlineJobs().catch((error) => {
    console.error("[cron online]", error);
    return { error: true };
  });
  const result = await runTelegramJobs();
  return NextResponse.json({ ok: true, ...result, online });
}
