import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { leadContactLinks, sendAdminTelegram } from "@/lib/leads";
import { formatPhone } from "@/lib/phone";
import { runTelegramJobs } from "@/lib/telegram-jobs";

// Trial lesson reminders to the admin's Telegram, 2 hours and 30 minutes before the lesson.
// Called every few minutes by an outside scheduler with "Authorization: Bearer <CRON_SECRET>"
// (Vercel Hobby crons run only once a day). Each reminder is sent once: its time is stored on the lead.
// The same call also runs the Telegram jobs (deadline reminders, Sunday reports): src/lib/telegram-jobs.ts.

const MINUTE = 60_000;

export async function GET(request: NextRequest) {
  // Spaces around a pasted key (in Vercel or in the scheduler) must not lock the reminders out
  const secret = process.env.CRON_SECRET?.trim();
  const given = request.headers.get("authorization")?.trim().replace(/^bearer\s+/i, "").trim();
  if (!secret || given !== secret) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const now = Date.now();
  const booked = await prisma.lead.findMany({
    where: { status: "BOOKED", trialAt: { gt: new Date(now), lte: new Date(now + 120 * MINUTE) } },
  });

  let sent = 0;
  for (const lead of booked) {
    const minutesLeft = (lead.trialAt!.getTime() - now) / MINUTE;
    const field = minutesLeft <= 30 ? "reminded30mAt" : "reminded2hAt";
    if (lead[field]) continue;
    // Claim the reminder first, so two overlapping runs never send it twice
    const claimed = await prisma.lead.updateMany({ where: { id: lead.id, [field]: null }, data: { [field]: new Date() } });
    if (claimed.count === 0) continue;
    const when = field === "reminded30mAt" ? "через 30 минут" : "через 2 часа";
    await sendAdminTelegram(
      `<b>Пробный урок ${when}</b>\n${lead.name}, ${formatPhone(lead.phone)}\nНачало: ${formatDateTime(lead.trialAt!, "ru")}\n\n${leadContactLinks(lead.phone)}`,
    );
    sent++;
  }
  // After the trial reminders, so a problem here can never hold those back
  const telegram = await runTelegramJobs().catch((error) => {
    console.error("[cron telegram]", error);
    return { failed: true };
  });
  return NextResponse.json({ ok: true, sent, telegram });
}
