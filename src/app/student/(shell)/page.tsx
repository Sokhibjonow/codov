import { ArrowRight, CalendarClock, CheckCircle2, ChevronRight, Download, Gift as GiftIcon, LayoutGrid, PartyPopper, RotateCcw, Video } from "lucide-react";
import Link from "next/link";
import { AssignmentStatusBadge } from "@/components/learn/AssignmentStatusBadge";
import { LessonMosaic, mosaicStates } from "@/components/learn/LessonMosaic";
import { StudentHomeHelp } from "@/components/help/StudentHelp";
import { TrialOffer } from "@/components/learn/TrialOffer";
import { TelegramCard } from "@/components/telegram/TelegramCard";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { formatDateTime, formatRelative, isPast } from "@/lib/format";
import { giftHref, giftsFor } from "@/lib/gifts";
import { getStudentHelp } from "@/lib/help-data";
import { getStudentCourses, getTrialOffer, pick } from "@/lib/learning";
import { countAcceptedWorks, getOwnPortfolio } from "@/lib/portfolio";
import { getStudentTasks, getTeacherReplies, nextTasks } from "@/lib/student-tasks";
import { videoMode } from "@/lib/online/rooms";
import { lessonWindow, nextOnlineLesson } from "@/lib/online/schedule";
import { MeetButton } from "@/components/online/MeetButton";

export default async function StudentDashboard() {
  const user = await requireUser("STUDENT");
  const { t, locale } = await getDictionary();
  const [courses, offer, tasks, replies, help, portfolio, worksCount, onlineLesson] = await Promise.all([
    getStudentCourses(user.id),
    getTrialOffer(user.id),
    getStudentTasks(user.id),
    getTeacherReplies(user.id),
    getStudentHelp(user.id),
    getOwnPortfolio(user.id),
    countAcceptedWorks(user.id),
    nextOnlineLesson(user.id),
  ]);
  const portfolioOn = !!portfolio?.isPublic;
  const meet = videoMode() === "meet";

  const current = courses.find((c) => c.nextLesson);
  // The hero shows the course in progress, or the last course when everything is done
  const heroCourse = current ?? courses.findLast((c) => c.total > 0);
  const hasLessons = courses.some((c) => c.total > 0);
  const gifts = giftsFor(courses.map((c) => c.titleUz));
  const upcoming = nextTasks(tasks, 4);
  const progressLabel = (c: { done: number; total: number }) => format(t.learn.progress, { done: c.done, total: c.total });

  return (
    <>
      {onlineLesson && (
        // «Ближайший онлайн-урок»: the lesson page, and (Meet) the way into Meet from 5 minutes before the start
        <div className="card mb-5 flex flex-wrap items-center gap-3 border-primary/40 bg-primary/5">
          <Video size={22} className="shrink-0 text-primary" />
          <span className="min-w-0 flex-1 font-extrabold">
            {format(t.online.upcomingLesson, { when: formatDateTime(onlineLesson.startsAt, locale) })}
          </span>
          <Link
            href={`/student/online/${onlineLesson.id}`}
            className={`btn text-sm ${meet ? "border border-border bg-surface" : "btn-primary"}`}
          >
            {t.online.openLesson}
          </Link>
          {meet && (
            <MeetButton
              href={onlineLesson.meetUrl}
              {...lessonWindow(onlineLesson, "student")}
              label={t.online.studentJoin}
              className="btn btn-primary text-sm"
            />
          )}
        </div>
      )}
      <section className="student-hero relative mb-5 overflow-hidden rounded-3xl border border-border p-5 sm:p-7 md:p-8">
        <div className="relative grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-10">
          <div className="min-w-0">
            <p className="font-semibold text-muted">{t.dashboard.studentSubtitle}</p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight md:text-4xl">{format(t.dashboard.hello, { name: user.firstName })}</h1>

            {current?.nextLesson ? (
              <div className="mt-6">
                <p className="text-xs font-extrabold uppercase tracking-wide text-primary">
                  {t.learn.continueLearning} · {pick(locale, current.titleUz, current.titleRu)}
                </p>
                <p className="mt-1.5 text-xl font-extrabold leading-snug md:text-2xl">{pick(locale, current.nextLesson.titleUz, current.nextLesson.titleRu)}</p>
                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
                  <Link href={`/student/lessons/${current.nextLesson.id}`} className="cta">
                    {current.done === 0 ? t.learn.start : t.learn.continue}
                    <ArrowRight size={20} />
                  </Link>
                  <span className="text-sm font-bold text-muted">{progressLabel(current)}</span>
                </div>
              </div>
            ) : (
              hasLessons &&
              !offer && (
                <p className="mt-6 flex items-center gap-2 text-lg font-extrabold text-success">
                  <PartyPopper size={22} />
                  {t.learn.allDone}
                </p>
              )
            )}
          </div>

          {heroCourse && heroCourse.total > 0 && (
            <LessonMosaic states={mosaicStates(heroCourse)} label={progressLabel(heroCourse)} className="justify-self-start lg:justify-self-end" />
          )}
        </div>
      </section>

      {offer && <TrialOffer offer={offer} t={t.trial} locale={locale} locked={!current && hasLessons} />}

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="card lg:col-span-3">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold">{t.dashboard.nextTasks}</h2>
            <Link href="/student/assignments" className="flex items-center gap-1 text-sm font-bold text-primary hover:underline">
              {t.dashboard.allTasks}
              <ChevronRight size={16} />
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <p className="py-4 text-muted">{t.assignments.emptyTodo}</p>
          ) : (
            <ul className="-mx-2 space-y-1">
              {upcoming.map((task) => {
                const overdue = task.dueAt !== null && isPast(task.dueAt);
                return (
                  <li key={task.id}>
                    <Link href={`/student/assignments/${task.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-background">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{pick(locale, task.titleUz, task.titleRu)}</span>
                        <span className="block truncate text-xs text-muted">{pick(locale, task.lesson.titleUz, task.lesson.titleRu)}</span>
                      </span>
                      {task.dueAt && (
                        <span className={`hidden items-center gap-1 text-xs font-bold sm:flex ${overdue ? "text-danger" : "text-muted"}`}>
                          <CalendarClock size={14} />
                          {overdue ? t.assignments.overdue : formatDateTime(task.dueAt, locale)}
                        </span>
                      )}
                      {task.status !== "NOT_STARTED" && <AssignmentStatusBadge status={task.status} t={t} />}
                      <ChevronRight size={18} className="shrink-0 text-muted" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="space-y-4 lg:col-span-2">
          <section className="card">
            <h2 className="mb-3 text-lg font-extrabold">{t.dashboard.teacherReplies}</h2>
            {replies.length === 0 ? (
              <p className="py-4 text-sm text-muted">{t.dashboard.noReplies}</p>
            ) : (
              <ul className="-mx-2 space-y-1">
                {replies.map((reply) => {
                  const accepted = reply.status === "ACCEPTED";
                  return (
                    <li key={reply.id}>
                      <Link href={`/student/assignments/${reply.assignment.id}`} className="flex gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-background">
                        <span className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full ${accepted ? "bg-success/10 text-success" : "bg-danger-soft text-danger"}`}>
                          {accepted ? <CheckCircle2 size={18} /> : <RotateCcw size={16} />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="truncate font-bold">{pick(locale, reply.assignment.titleUz, reply.assignment.titleRu)}</span>
                            {accepted && reply.score != null && (
                              <span className="shrink-0 text-sm font-extrabold text-success">
                                {format(t.submissions.scoreOf, { score: reply.score, max: reply.assignment.maxScore })}
                              </span>
                            )}
                          </span>
                          {reply.teacherComment && <span className="mt-0.5 line-clamp-2 block text-sm">{reply.teacherComment}</span>}
                          <span className="mt-0.5 block text-xs text-muted">
                            {accepted ? t.assignments.status.ACCEPTED : t.assignments.status.RETURNED}
                            {reply.reviewedAt && ` · ${formatRelative(reply.reviewedAt.toISOString(), locale)}`}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <StudentHomeHelp t={t} locale={locale} items={help} />
          {(portfolio || worksCount > 0) && (
            <Link href="/student/portfolio" className="card group flex items-center gap-3 transition hover:-translate-y-0.5 hover:shadow-lg">
              <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${portfolioOn ? "bg-primary text-white" : "bg-primary-soft text-primary"}`}>
                <LayoutGrid size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold group-hover:text-primary">{t.portfolio.homeTitle}</span>
                <span className="block text-sm text-muted">
                  {portfolioOn
                    ? format(t.portfolio.homeOn, { works: worksCount, views: portfolio?.views ?? 0 })
                    : portfolio?.requestedAt
                      ? t.portfolio.homeRequested
                      : t.portfolio.homeOff}
                </span>
              </span>
              <span className="shrink-0 text-sm font-bold text-primary">{portfolio ? t.portfolio.homeOpen : t.portfolio.homeStart}</span>
            </Link>
          )}
        </div>
      </div>

      <TelegramCard userId={user.id} t={t} />

      {courses.length > 1 && (
        <section className="mt-6">
          <h2 className="mb-3 text-lg font-extrabold">{t.dashboard.myCourses}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {courses.map((course) => (
              <Link key={course.id} href={`/student/courses/${course.id}`} className="card flex items-center gap-4 transition hover:-translate-y-0.5 hover:shadow-lg">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-extrabold">{pick(locale, course.titleUz, course.titleRu)}</span>
                  <span className="mt-0.5 block text-xs font-semibold text-muted">{progressLabel(course)}</span>
                </span>
                {course.total > 0 && <LessonMosaic states={mosaicStates(course)} label={progressLabel(course)} size="sm" className="shrink-0" />}
              </Link>
            ))}
          </div>
        </section>
      )}

      {gifts.length > 0 && (
        <section className="card mt-6">
          <h2 className="mb-1 flex items-center gap-2 text-lg font-extrabold">
            <GiftIcon size={20} className="text-primary" />
            {t.dashboard.gifts}
          </h2>
          <p className="mb-2 text-sm text-muted">{t.gift.text}</p>
          <ul className="divide-y divide-border">
            {gifts.map((gift) => (
              <li key={gift.href} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1 font-bold">{pick(locale, gift.titleUz, gift.titleRu)}</span>
                <a href={giftHref(gift, locale)} download className="btn btn-ghost shrink-0 px-3 py-1.5 text-sm text-primary">
                  <Download size={16} />
                  {t.gift.download}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
