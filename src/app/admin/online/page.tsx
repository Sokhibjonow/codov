import { CalendarClock, PlugZap, Video } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CopyLink, LessonCard, PurgeOldRecordings, SlotForm } from "@/components/online/AdminOnline";
import { MeetButton } from "@/components/online/MeetButton";
import { PageHeader } from "@/components/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDay } from "@/lib/format";
import { studentLessonUrl } from "@/lib/online/jobs";
import { relayConfigured } from "@/lib/online/recordings";
import { callProvider, videoMode } from "@/lib/online/rooms";
import { closesAt, ensureLessons, formatTime, lessonPhase, lessonWindow, tashkentClock } from "@/lib/online/schedule";
import { lessonAction, removeSlotAction, saveSlotAction } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDictionary();
  return { title: t.online.title };
}

const tashkentDay = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(date);

export default async function OnlineLessonsPage() {
  await requireUser("ADMIN");
  const { t, locale } = await getDictionary();
  const to = t.online;
  await ensureLessons();

  const now = new Date();
  const dayStart = new Date(`${tashkentDay(now)}T00:00:00+05:00`);
  const [slots, students, lessons] = await Promise.all([
    prisma.onlineSlot.findMany({
      where: { isActive: true },
      orderBy: [{ weekday: "asc" }, { startMinute: "asc" }],
      include: { student: { select: { firstName: true, lastName: true } } },
    }),
    prisma.user.findMany({
      where: { role: "STUDENT", isActive: true },
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
      select: { id: true, firstName: true, lastName: true },
    }),
    prisma.onlineLesson.findMany({
      where: { startsAt: { gte: dayStart, lt: new Date(dayStart.getTime() + 8 * 86_400_000) } },
      orderBy: { startsAt: "asc" },
      include: { student: { select: { firstName: true, lastName: true } } },
    }),
  ]);
  const name = (s: { firstName: string; lastName: string }) => `${s.firstName} ${s.lastName}`.trim();
  const studentOptions = students.map((s) => ({ id: s.id, name: name(s) }));
  const provider = callProvider();
  const meet = videoMode() === "meet";

  const days = new Map<string, typeof lessons>();
  for (const lesson of lessons) {
    const day = tashkentDay(lesson.startsAt);
    days.set(day, [...(days.get(day) ?? []), lesson]);
  }

  return (
    <>
      <PageHeader title={to.title} subtitle={to.subtitle} />
      <PurgeOldRecordings />

      <div className="grid items-start gap-6 lg:grid-cols-5">
        <section className="card space-y-4 lg:col-span-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-extrabold">
              <CalendarClock size={20} className="text-primary" />
              {to.slotsTitle}
            </h2>
            <p className="mt-1 text-sm text-muted">{to.slotsHint}</p>
          </div>
          {slots.length === 0 ? (
            <p className="text-muted">{to.noSlots}</p>
          ) : (
            <ul className="divide-y divide-border">
              {slots.map((slot) => (
                <li key={slot.id} className="py-2">
                  <details>
                    <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="w-12 font-extrabold">{to.weekdays[slot.weekday - 1]}</span>
                      <span className="font-mono font-bold">{formatTime(slot.startMinute)}</span>
                      <span className="flex-1">{name(slot.student)}</span>
                      {!slot.meetUrl && <Badge tone="danger">{to.noMeetLink}</Badge>}
                      <span className="text-sm text-muted">
                        {slot.durationMin} {to.duration.toLowerCase()}
                      </span>
                    </summary>
                    <div className="mt-3 space-y-3 rounded-2xl bg-background p-3">
                      <SlotForm
                        action={saveSlotAction}
                        t={to}
                        students={studentOptions}
                        values={{
                          id: slot.id,
                          studentId: slot.studentId,
                          weekday: slot.weekday,
                          time: formatTime(slot.startMinute),
                          durationMin: slot.durationMin,
                          meetUrl: slot.meetUrl ?? "",
                          guestLink: slot.guestLink,
                        }}
                      />
                      <form action={removeSlotAction}>
                        <input type="hidden" name="id" value={slot.id} />
                        <SubmitButton className="btn border border-border bg-surface text-sm text-danger" confirmText={to.removeSlotConfirm}>
                          {to.removeSlot}
                        </SubmitButton>
                      </form>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}
          <details className="rounded-2xl border border-border p-3">
            <summary className="cursor-pointer font-bold">{to.addSlot}</summary>
            <div className="mt-3">
              <SlotForm action={saveSlotAction} t={to} students={studentOptions} />
            </div>
          </details>
        </section>

        <aside className="card space-y-2 text-sm lg:col-span-2">
          <p className="flex items-center gap-2 font-extrabold">
            <PlugZap size={18} className="text-primary" />
            {to.setupTitle}
          </p>
          <p className={provider ? "" : "font-bold text-danger"}>
            {provider === "meet"
              ? to.providerMeet
              : provider === "daily"
                ? to.providerDaily
                : provider === "local"
                  ? to.providerLocal
                  : to.providerNone}
          </p>
          <p className={relayConfigured() ? "" : "text-danger"}>{relayConfigured() ? to.relayOn : to.relayOff}</p>
          <p className="text-muted">{to.reminderNote}</p>
        </aside>
      </div>

      <h2 className="mb-3 mt-8 text-lg font-extrabold">{to.upcomingTitle}</h2>
      {lessons.length === 0 ? (
        <p className="text-muted">{to.noLessons}</p>
      ) : (
        <div className="space-y-6">
          {[...days].map(([day, list]) => (
            <section key={day}>
              <h3 className="mb-2 font-bold text-muted">{formatDay(day, locale)}</h3>
              <ul className="space-y-3">
                {list.map((lesson) => {
                  const phase = lessonPhase(lesson, "teacher", now);
                  const live = phase === "open" && now >= lesson.startsAt && now <= closesAt(lesson);
                  return (
                    <li key={lesson.id} className="card">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-mono text-lg font-extrabold">{tashkentClock(lesson.startsAt)}</span>
                        <span className="min-w-0 flex-1 font-bold">{name(lesson.student)}</span>
                        {lesson.status === "CANCELLED" && <Badge tone="danger">{to.statusCancelled}</Badge>}
                        {phase === "over" && lesson.status !== "CANCELLED" && <Badge>{to.statusEnded}</Badge>}
                        {live && <Badge tone="success">{to.statusLive}</Badge>}
                        {lesson.studentSentAt && <Badge tone="success">{to.sentToStudent}</Badge>}
                        {lesson.status === "SCHEDULED" && phase !== "over" && (
                          <>
                            <CopyLink url={studentLessonUrl(lesson)} label={to.copyLink} copiedLabel={to.copied} />
                            {meet && (
                              <MeetButton
                                href={lesson.meetUrl}
                                {...lessonWindow(lesson, "student")}
                                label={to.studentJoin}
                                className="btn btn-primary text-sm"
                              />
                            )}
                            <Link
                              href={`/admin/online/${lesson.id}/room`}
                              className={`btn text-sm ${meet ? "border border-border bg-surface" : "btn-primary"}`}
                            >
                              <Video size={16} />
                              {meet ? to.openLessonPage : to.openRoom}
                            </Link>
                          </>
                        )}
                      </div>
                      {lesson.topic && <p className="mt-1 text-sm text-muted">{lesson.topic}</p>}
                      <details>
                        <summary className="mt-2 cursor-pointer text-sm font-bold text-primary">{to.lessonDetails}</summary>
                        <LessonCard
                          action={lessonAction}
                          t={to}
                          lesson={{
                            id: lesson.id,
                            topic: lesson.topic ?? "",
                            guestLink: lesson.guestLink,
                            status: lesson.status,
                            sendToStudent: lesson.sendToStudent,
                          }}
                        />
                      </details>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
