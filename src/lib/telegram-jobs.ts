import { prisma } from "./db";
import { claimJob } from "./jobs";
import { sendAdminTelegram } from "./leads";
import { ensureDeadlineReminders } from "./notifications";
import { telegramConfigured } from "./telegram";
import { adminWeeklyReport, sendWeeklyReports, weekEnd } from "./weekly-report";

// Telegram work that runs on a clock, called by the outside scheduler through /api/cron/telegram
// (Vercel Hobby crons run only once a day):
//   • every hour: deadline reminders for linked students, even if they don't open the site
//   • Sunday 19:00 Tashkent and the next 24 hours: the weekly reports, in batches until the call's time is up
// Exactly once: the hourly job and the teacher's report are claimed in JobRun, each person's report in
// User.weeklyReportAt, each deadline reminder by the unique Notification key. A claim comes before the
// send, so a failed send is not retried (at most once, never twice).

const HOUR = 60 * 60 * 1000;
const REPORT_WINDOW = 24 * HOUR;
// Leaves room under the route's 60-second limit for the batch that is already running
const SEND_BUDGET_MS = 35_000;

export async function runTelegramJobs(now = new Date()) {
  if (!telegramConfigured()) return { skipped: true };
  const started = Date.now();
  const result = { deadlines: 0, reports: 0, adminReport: false };

  if (await claimJob("telegram-deadlines", new Date(now.getTime() - 55 * 60 * 1000), now)) {
    const students = await prisma.user.findMany({
      where: { role: "STUDENT", isActive: true, telegramChatId: { not: null } },
      select: { id: true },
    });
    // The reminder is a notification: notify() sends it to Telegram and keeps it in the bell
    for (const s of students) await ensureDeadlineReminders(s.id);
    result.deadlines = students.length;
  }

  const end = weekEnd(now);
  if (now.getTime() - end.getTime() < REPORT_WINDOW) {
    if (await claimJob("weekly-admin", end, now)) {
      await sendAdminTelegram(await adminWeeklyReport(end));
      result.adminReport = true;
    }
    for (;;) {
      const batch = await sendWeeklyReports(end);
      result.reports += batch.sent;
      if (batch.processed === 0 || Date.now() - started > SEND_BUDGET_MS) break;
    }
  }
  return result;
}
