import { prisma } from "./db";
import { claimJob } from "./jobs";
import { sendAdminTelegram } from "./leads";
import { ensureDeadlineReminders } from "./notifications";
import { telegramConfigured } from "./telegram";
import { adminWeeklyReport, sendWeeklyReports, weekEnd } from "./weekly-report";

// Telegram work that runs on a clock, piggybacking on the scheduler that calls /api/cron/leads
// every few minutes (Vercel Hobby crons run only once a day):
//   • every hour: deadline reminders for linked students, even if they don't open the site
//   • Sunday 19:00 Tashkent and the next 24 hours: the weekly reports, a batch per call

const HOUR = 60 * 60 * 1000;
const REPORT_WINDOW = 24 * HOUR;

export async function runTelegramJobs(now = new Date()) {
  if (!telegramConfigured()) return { skipped: true };
  const result = { deadlines: 0, reports: 0, adminReport: false };

  if (await claimJob("telegram-deadlines", new Date(now.getTime() - 55 * 60 * 1000))) {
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
    if (await claimJob("weekly-admin", end)) {
      await sendAdminTelegram(await adminWeeklyReport(end));
      result.adminReport = true;
    }
    result.reports = await sendWeeklyReports(end);
  }
  return result;
}
