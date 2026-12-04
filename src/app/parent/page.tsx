import { ArrowRight, MessageCircle } from "lucide-react";
import Link from "next/link";
import { TelegramCard } from "@/components/telegram/TelegramCard";
import { ChildHero, StatsCard, TeacherWordsCard, TodoCard, WeekCard, WorksCard } from "@/components/parent/ParentBlocks";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { loadChildOverview } from "@/lib/parent-home";
import { fullName } from "@/lib/users";

export default async function ParentDashboard() {
  const user = await requireUser("PARENT");
  const { t, locale } = await getDictionary();
  const tp = t.parent;

  const links = await prisma.parentChild.findMany({
    where: { parentId: user.id, child: { isActive: true, role: "STUDENT" } },
    orderBy: { child: { firstName: "asc" } },
    select: {
      child: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          groupMemberships: { where: { group: { isArchived: false } }, select: { group: { select: { name: true } } } },
        },
      },
    },
  });
  const children = await Promise.all(links.map(async ({ child }) => ({ child, data: await loadChildOverview(child.id, 3, 2) })));
  const greeting = format(t.dashboard.hello, { name: user.firstName });
  const single = children.length === 1;

  if (children.length === 0)
    return (
      <section className="student-hero relative overflow-hidden rounded-3xl border border-border p-5 sm:p-7 md:p-8">
        <p className="font-semibold text-muted">{tp.subtitle}</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight md:text-4xl">{greeting}</h1>
        <p className="mt-4 text-muted">{t.dashboard.noChildren}</p>
      </section>
    );

  return (
    <>
      {!single && (
        <div className="mb-5">
          <p className="font-semibold text-muted">{tp.subtitle}</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight md:text-4xl">{greeting}</h1>
        </div>
      )}

      {children.map(({ child, data }) => {
        const detailsHref = `/parent/children/${child.id}`;
        const actions = (
          <>
            <Link href={detailsHref} className="btn btn-primary">
              {tp.open}
              <ArrowRight size={18} />
            </Link>
            <Link href="/parent/chat" className="btn border border-border bg-surface">
              <MessageCircle size={18} />
              {t.progress.writeTeacher}
            </Link>
          </>
        );
        return (
          <div key={child.id} className="mb-8 last:mb-0">
            <ChildHero
              t={t}
              locale={locale}
              firstName={child.firstName}
              name={fullName(child)}
              groups={child.groupMemberships.map((m) => m.group.name).join(", ")}
              state={data.state}
              course={data.course}
              lastActive={data.week.lastActive}
              actions={actions}
              greeting={single ? greeting : undefined}
            />
            <div className="grid items-start gap-4 lg:grid-cols-5">
              <div className="space-y-4 lg:col-span-3">
                <TodoCard t={t} locale={locale} todos={data.todos} />
                <WorksCard t={t} locale={locale} works={data.works} childId={child.id} moreHref={detailsHref} />
              </div>
              <div className="space-y-4 lg:col-span-2">
                <WeekCard t={t} locale={locale} week={data.week} />
                <StatsCard t={t} summary={data.report.summary} />
                <TeacherWordsCard t={t} locale={locale} words={data.words} />
              </div>
            </div>
          </div>
        );
      })}

      <TelegramCard userId={user.id} t={t} />
    </>
  );
}
