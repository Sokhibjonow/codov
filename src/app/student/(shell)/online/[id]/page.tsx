import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StudentLessonEntry } from "@/components/online/StudentLessonEntry";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDay } from "@/lib/format";
import { opensAt, tashkentClock } from "@/lib/online/schedule";

// The student's online lesson in their own cabinet (the link from Telegram and from the teacher). The call
// started here stays on in a floating window while the student opens tasks (see StudentCallProvider).

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDictionary();
  return { title: t.online.studentTitle };
}

const tashkentDay = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(date);

export default async function StudentOnlineLessonPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("STUDENT");
  const [{ id }, { t, locale }] = await Promise.all([params, getDictionary()]);
  const lesson = await prisma.onlineLesson.findFirst({ where: { id, studentId: user.id } });
  if (!lesson) notFound();
  const to = t.online;
  const when = `${formatDay(tashkentDay(lesson.startsAt), locale, { weekday: "long", day: "numeric", month: "long" })}, ${tashkentClock(lesson.startsAt)}`;

  return (
    <div className="py-6">
      <StudentLessonEntry
        lessonKey={{ lessonId: lesson.id }}
        helloText={format(to.studentHello, { name: user.firstName, when })}
        earlyText={format(to.studentEarly, { time: tashkentClock(opensAt(lesson, "student")) })}
        fallbackUrl={lesson.fallbackUrl}
        assignmentsHref="/student/assignments"
      />
    </div>
  );
}
