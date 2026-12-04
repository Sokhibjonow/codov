import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StudentRoom } from "@/components/online/StudentRoom";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { prisma } from "@/lib/db";
import { formatDay } from "@/lib/format";
import { opensAt, tashkentClock } from "@/lib/online/schedule";

// The student's online lesson, opened by the secret link from the teacher or the Telegram reminder.
// No login: the link itself is the key, and it works for this one lesson only.

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDictionary();
  return { title: t.online.studentTitle, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

const tashkentDay = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(date);

export default async function OnlineLessonPage({ params }: { params: Promise<{ token: string }> }) {
  const [{ token }, { t, locale }] = await Promise.all([params, getDictionary()]);
  const lesson = await prisma.onlineLesson.findUnique({
    where: { joinToken: token },
    include: { student: { select: { firstName: true, isActive: true } } },
  });
  if (!lesson || !lesson.student.isActive) notFound();
  const to = t.online;
  const when = `${formatDay(tashkentDay(lesson.startsAt), locale, { weekday: "long", day: "numeric", month: "long" })}, ${tashkentClock(lesson.startsAt)}`;

  return (
    <StudentRoom
      t={to}
      token={token}
      helloText={format(to.studentHello, { name: lesson.student.firstName, when })}
      earlyText={format(to.studentEarly, { time: tashkentClock(opensAt(lesson, "student")) })}
      fallbackUrl={lesson.fallbackUrl}
    />
  );
}
