import { ArrowRight, PartyPopper } from "lucide-react";
import Link from "next/link";
import { LessonMosaic, mosaicStates } from "@/components/learn/LessonMosaic";
import { ProgressBar } from "@/components/learn/ProgressBar";
import { PageHeader } from "@/components/PageHeader";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { getStudentCourses, pick } from "@/lib/learning";

export default async function StudentCoursesPage() {
  const user = await requireUser("STUDENT");
  const { t, locale } = await getDictionary();
  const courses = await getStudentCourses(user.id);

  return (
    <>
      <PageHeader title={t.nav.courses} />

      {courses.length === 0 ? (
        <p className="card py-10 text-center text-muted">{t.learn.noCourses}</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {courses.map((course) => {
            const label = format(t.learn.progress, { done: course.done, total: course.total });
            return (
              <div key={course.id} className="card flex flex-col gap-4 overflow-hidden p-0">
                <Link href={`/student/courses/${course.id}`} className="student-hero flex min-h-28 items-center justify-center border-b border-border px-5 py-6">
                  {course.total > 0 ? (
                    <LessonMosaic states={mosaicStates(course)} label={label} className="[--mosaic-tile:1.35rem]" />
                  ) : (
                    <span className="text-sm text-muted">{t.learn.noLessonsYet}</span>
                  )}
                </Link>

                <div className="flex flex-1 flex-col gap-4 px-5 pb-5">
                  <Link href={`/student/courses/${course.id}`} className="block hover:text-primary">
                    <h2 className="line-clamp-2 text-lg font-extrabold leading-snug">{pick(locale, course.titleUz, course.titleRu)}</h2>
                    <p className="mt-1 line-clamp-2 text-sm text-muted">{pick(locale, course.descriptionUz, course.descriptionRu)}</p>
                  </Link>

                  <div className="mt-auto space-y-3">
                    <ProgressBar done={course.done} total={course.total} label={label} />
                    {course.total === 0 ? null : course.nextLesson ? (
                      <Link href={`/student/lessons/${course.nextLesson.id}`} className="btn btn-primary w-full">
                        {course.done === 0 ? t.learn.start : t.learn.continue}
                        <ArrowRight size={18} />
                      </Link>
                    ) : (
                      <p className="flex items-center justify-center gap-2 rounded-xl bg-success/10 py-2.5 font-bold text-success">
                        <PartyPopper size={18} />
                        {t.learn.courseCompleted}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
