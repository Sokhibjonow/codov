import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { StudentCallProvider } from "@/components/online/StudentCall";
import { StudentLessonEntry } from "@/components/online/StudentLessonEntry";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { prisma } from "@/lib/db";
import { formatDay } from "@/lib/format";
import { videoMode } from "@/lib/online/rooms";
import { GUEST_EARLY_MIN, guestLinkState, lessonWindow, opensAt, tashkentClock } from "@/lib/online/schedule";

// The secret link of an online lesson. No password: the link is the key, for this one lesson only, and only
// for a student without a platform account (the slot's "вход по секретной ссылке"). Google Meet (default): a
// simple page with the button into Meet. Daily: the call on the whole page. A student with an account is sent
// to the lesson in their cabinet, signing in first if needed. The link works from an hour before the start until
// the room closes (guestLinkState); the Meet link is never in this page, the student API gives it while open.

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
  if (!lesson.guestLink) redirect(`/student/online/${lesson.id}`);
  const to = t.online;
  const video = videoMode();
  const state = guestLinkState(lesson);
  if (state !== "on") {
    const from = new Date(lesson.startsAt.getTime() - GUEST_EARLY_MIN * 60_000);
    const fromText = `${formatDay(tashkentDay(from), locale, { weekday: "long", day: "numeric", month: "long" })}, ${tashkentClock(from)}`;
    return (
      <main className="grid min-h-dvh place-items-center bg-background p-4">
        <div className="card mx-auto w-full max-w-md space-y-4 text-center">
          <h1 className="text-2xl font-extrabold">{to.studentTitle}</h1>
          <p className={state === "after" ? "font-bold" : "text-muted"}>{state === "before" ? format(to.guestLinkLater, { when: fromText }) : lesson.status === "CANCELLED" ? to.studentCancelled : to.studentOver}</p>
        </div>
      </main>
    );
  }
  const when = `${formatDay(tashkentDay(lesson.startsAt), locale, { weekday: "long", day: "numeric", month: "long" })}, ${tashkentClock(lesson.startsAt)}`;

  return (
    <StudentCallProvider t={to} mode="full" video={video}>
      <main className="grid min-h-dvh place-items-center bg-background p-4">
        <StudentLessonEntry
          lessonKey={{ token }}
          helloText={format(to.studentHello, { name: lesson.student.firstName, when })}
          earlyText={format(video === "meet" ? to.studentEarlyMeet : to.studentEarly, { time: tashkentClock(opensAt(lesson, "student")) })}
          meetUrl={null}
          meetWindow={lessonWindow(lesson, "student")}
        />
      </main>
    </StudentCallProvider>
  );
}
