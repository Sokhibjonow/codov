import { ArrowRight, Check, Lock } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/admin/BackLink";
import { AttachmentsList } from "@/components/attachments/AttachmentsList";
import { GiftCard } from "@/components/learn/GiftCard";
import { LessonMosaic, mosaicStates } from "@/components/learn/LessonMosaic";
import { ProgressBar } from "@/components/learn/ProgressBar";
import { TrialOffer } from "@/components/learn/TrialOffer";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { attachmentOrder, attachmentSelect } from "@/lib/attachments";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { giftsFor } from "@/lib/gifts";
import { getStudentCourses, getTrialOffer, pick } from "@/lib/learning";

export default async function StudentCoursePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("STUDENT");
  const { id } = await params;
  const { t, locale } = await getDictionary();

  const [course] = await getStudentCourses(user.id, id);
  if (!course) notFound();

  // Access was checked by getStudentCourses above
  const [attachments, offer] = await Promise.all([
    prisma.attachment.findMany({ where: { courseId: course.id }, orderBy: attachmentOrder, select: attachmentSelect }),
    course.trialLimit != null ? getTrialOffer(user.id) : null,
  ]);
  const trialLimit = course.trialLimit;
  // Why a lesson is closed: past the free part of a trial, or waiting for the previous lesson
  const lockedReason = (n: number) =>
    trialLimit == null ? t.learn.lockedShort : n > trialLimit ? t.trial.lockedShort : t.trial.lockedNextShort;

  let lessonNumber = 0;
  const modules = course.modules
    .filter((m) => m.lessons.length > 0)
    .map((m) => ({ ...m, lessons: m.lessons.map((l) => ({ ...l, number: ++lessonNumber })) }));
  const label = format(t.learn.progress, { done: course.done, total: course.total });

  return (
    <>
      <BackLink href="/student/courses" label={t.nav.courses} />

      <section className="student-hero mb-5 overflow-hidden rounded-3xl border border-border p-5 sm:p-7">
        <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-10">
          <div className="min-w-0 space-y-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">{pick(locale, course.titleUz, course.titleRu)}</h1>
              <p className="mt-1 text-muted">{pick(locale, course.descriptionUz, course.descriptionRu)}</p>
            </div>
            <ProgressBar done={course.done} total={course.total} label={label} />
            {course.nextLesson && (
              <Link href={`/student/lessons/${course.nextLesson.id}`} className="cta">
                {course.done === 0 ? t.learn.start : t.learn.continue}
                <ArrowRight size={20} />
              </Link>
            )}
          </div>
          {course.total > 0 && <LessonMosaic states={mosaicStates(course)} label={label} className="justify-self-start lg:justify-self-end" />}
        </div>
      </section>

      {offer && <TrialOffer offer={offer} t={t.trial} locale={locale} locked={!course.nextLesson && course.total > (trialLimit ?? 0)} />}

      {giftsFor([course.titleUz]).map((gift) => (
        <GiftCard key={gift.href} gift={gift} t={t.gift} locale={locale} />
      ))}

      <AttachmentsList items={attachments} t={t} className="mb-4" />

      {modules.length === 0 && <p className="card py-10 text-center text-muted">{t.learn.noLessonsYet}</p>}

      <div className="space-y-4">
        {modules.map((module, i) => {
          const moduleDone = module.lessons.filter((l) => course.completed.has(l.id)).length;
          return (
            <section key={module.id} className="card">
              <header className="mb-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-extrabold uppercase tracking-wide text-primary">{format(t.courses.module, { n: i + 1 })}</p>
                  <h2 className="text-lg font-extrabold">{pick(locale, module.titleUz, module.titleRu)}</h2>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${moduleDone === module.lessons.length ? "bg-success/10 text-success" : "bg-background text-muted"}`}>
                  {moduleDone} / {module.lessons.length}
                </span>
              </header>

              <ol>
                {module.lessons.map((lesson, index) => {
                  const done = course.completed.has(lesson.id);
                  const isNext = course.nextLesson?.id === lesson.id;
                  const open = course.open.has(lesson.id);
                  const last = index === module.lessons.length - 1;
                  const title = pick(locale, lesson.titleUz, lesson.titleRu);

                  const node = done ? (
                    <span className="flex size-9 items-center justify-center rounded-full bg-brand text-on-color">
                      <Check size={18} strokeWidth={3} />
                    </span>
                  ) : isNext ? (
                    <span className="path-next-dot flex size-9 items-center justify-center rounded-full bg-brand ring-4 ring-brand/20">
                      <span className="size-3 rounded-full bg-on-color" />
                    </span>
                  ) : open ? (
                    <span className="flex size-9 items-center justify-center rounded-full border-2 border-brand bg-surface">
                      <span className="size-2.5 rounded-full bg-brand/40" />
                    </span>
                  ) : (
                    <span className="flex size-9 items-center justify-center rounded-full border border-border bg-background text-muted">
                      <Lock size={15} />
                    </span>
                  );

                  return (
                    <li key={lesson.id} className="relative grid grid-cols-[2.25rem_minmax(0,1fr)] gap-3 pb-2">
                      {!last && (
                        <span aria-hidden="true" className={`absolute bottom-0 left-[1.0625rem] top-10 w-0.5 rounded-full ${done ? "bg-brand/50" : "bg-border"}`} />
                      )}
                      <span className="relative pt-1">{node}</span>

                      {!open ? (
                        <span className="min-w-0 py-1.5 text-muted">
                          <span className="block truncate font-bold">{title}</span>
                          <span className="block text-xs font-semibold">{lockedReason(lesson.number)}</span>
                        </span>
                      ) : isNext ? (
                        <Link
                          href={`/student/lessons/${lesson.id}`}
                          className="flex min-w-0 flex-col gap-3 rounded-2xl border border-primary/25 bg-primary-soft/70 p-3 transition-colors hover:border-primary/50 sm:flex-row sm:items-center"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block text-xs font-extrabold uppercase tracking-wide text-primary">{t.learn.youAreHere}</span>
                            <span className="block font-extrabold">{title}</span>
                          </span>
                          <span className="btn btn-primary shrink-0 py-2 text-sm">
                            {course.done === 0 ? t.learn.start : t.learn.continue}
                            <ArrowRight size={16} />
                          </span>
                        </Link>
                      ) : (
                        <Link href={`/student/lessons/${lesson.id}`} className={`-mx-2 min-w-0 rounded-xl px-2 transition-colors hover:bg-background ${done ? "py-1.5" : "py-3"}`}>
                          <span className="block truncate font-bold">{title}</span>
                          {done && <span className="block text-xs font-semibold text-muted">{t.learn.lessonDone}</span>}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>
    </>
  );
}
