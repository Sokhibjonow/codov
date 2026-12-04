import { LayoutGrid, MessageCircle } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/admin/BackLink";
import { CertificateList } from "@/components/certificates/CertificateList";
import { ChildHero, StatsCard, TeacherWordsCard, TodoCard, WeekCard, WorksCard } from "@/components/parent/ParentBlocks";
import { StudentReport } from "@/components/progress/StudentReport";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { certificateSelect } from "@/lib/certificates";
import { prisma } from "@/lib/db";
import { loadChildOverview } from "@/lib/parent-home";
import { getOwnPortfolio, portfolioPath } from "@/lib/portfolio";
import { fullName } from "@/lib/users";

export default async function ParentChildPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("PARENT");
  const { id } = await params;
  const { t, locale } = await getDictionary();

  // Only the parent's own children
  const link = await prisma.parentChild.findFirst({
    where: { parentId: user.id, childId: id, child: { isActive: true, role: "STUDENT" } },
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
  if (!link) notFound();
  const { child } = link;

  const [data, certificates, portfolio] = await Promise.all([
    loadChildOverview(child.id, 9, 5),
    prisma.certificate.findMany({ where: { userId: child.id }, orderBy: { issuedAt: "desc" }, select: certificateSelect }),
    getOwnPortfolio(child.id),
  ]);

  return (
    <>
      <BackLink href="/parent" label={t.nav.dashboard} />
      <ChildHero
        t={t}
        locale={locale}
        firstName={child.firstName}
        name={fullName(child)}
        groups={child.groupMemberships.map((m) => m.group.name).join(", ")}
        state={data.state}
        course={data.course}
        lastActive={data.week.lastActive}
        actions={
          <>
            <Link href="/parent/chat" className="btn border border-border bg-surface">
              <MessageCircle size={18} />
              {t.progress.writeTeacher}
            </Link>
            {portfolio?.isPublic && (
              <a href={portfolioPath(portfolio.code)} target="_blank" rel="noopener" className="btn border border-border bg-surface">
                <LayoutGrid size={18} />
                {t.portfolio.parentButton}
              </a>
            )}
          </>
        }
      />

      <div className="mb-4 grid items-start gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          <TodoCard t={t} locale={locale} todos={data.todos} />
          <TeacherWordsCard t={t} locale={locale} words={data.words} />
        </div>
        <div className="space-y-4 lg:col-span-2">
          <WeekCard t={t} locale={locale} week={data.week} />
          <StatsCard t={t} summary={data.report.summary} />
        </div>
      </div>

      <div className="mb-4">
        <WorksCard t={t} locale={locale} works={data.works} childId={child.id} />
      </div>

      {certificates.length > 0 && (
        <div className="mb-4">
          <CertificateList t={t} locale={locale} items={certificates} href={(c) => `/c/${c.code}`} />
        </div>
      )}

      <h2 className="mb-3 mt-8 text-xl font-extrabold">{t.parent.progressTitle}</h2>
      <StudentReport t={t} locale={locale} report={data.report} parentView />
    </>
  );
}
