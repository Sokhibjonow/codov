import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TeacherRoom } from "@/components/online/TeacherRoom";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDay } from "@/lib/format";
import { videoMode } from "@/lib/online/rooms";
import { lessonWindow, opensAt, tashkentClock } from "@/lib/online/schedule";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDictionary();
  return { title: t.online.title };
}

const tashkentDay = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(date);

export default async function TeacherRoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ auto?: string }>;
}) {
  const teacher = await requireUser("ADMIN");
  const [{ id }, { auto }, { t, locale }] = await Promise.all([params, searchParams, getDictionary()]);
  const lesson = await prisma.onlineLesson.findUnique({
    where: { id },
    include: { student: { select: { firstName: true, lastName: true } } },
  });
  if (!lesson) notFound();

  return (
    <TeacherRoom
      // A new lesson is a new room: everything starts fresh
      key={lesson.id}
      dict={t}
      teacherName={`${teacher.firstName} ${teacher.lastName}`.trim()}
      autoJoin={auto === "1"}
      video={videoMode()}
      lesson={{
        id: lesson.id,
        studentName: `${lesson.student.firstName} ${lesson.student.lastName}`.trim(),
        whenText: `${formatDay(tashkentDay(lesson.startsAt), locale)}, ${tashkentClock(lesson.startsAt)}`,
        opensText: format(t.online.opensAt, { time: tashkentClock(opensAt(lesson, "teacher")) }),
        topic: lesson.topic ?? "",
        meetUrl: lesson.meetUrl,
        // The Meet button appears together with the student's (5 minutes before the start)
        meetWindow: lessonWindow(lesson, "student"),
        meetOpensText: format(t.online.meetOpensAt, { time: tashkentClock(opensAt(lesson, "student")) }),
      }}
    />
  );
}
