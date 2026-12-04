import { LayoutGrid } from "lucide-react";
import Link from "next/link";
import { CertificateList } from "@/components/certificates/CertificateList";
import { PageHeader } from "@/components/PageHeader";
import { StudentReport } from "@/components/progress/StudentReport";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { certificateSelect, issueAndNotify } from "@/lib/certificates";
import { prisma } from "@/lib/db";
import { getStudentReport } from "@/lib/progress";

export default async function StudentProgressPage() {
  const user = await requireUser("STUDENT");
  const { t, locale } = await getDictionary();
  // Catches up on courses finished before certificates existed (a review issues them right away)
  await issueAndNotify(user.id);
  const [report, certificates] = await Promise.all([
    getStudentReport(user.id),
    prisma.certificate.findMany({ where: { userId: user.id }, orderBy: { issuedAt: "desc" }, select: certificateSelect }),
  ]);

  return (
    <>
      <PageHeader
        title={t.progress.title}
        actions={
          <Link href="/student/portfolio" className="btn border border-border bg-surface">
            <LayoutGrid size={18} />
            {t.portfolio.homeTitle}
          </Link>
        }
      />
      <div className="mb-4">
        <CertificateList t={t} locale={locale} items={certificates} href={(c) => `/student/certificates/${c.id}`} showEmpty />
      </div>
      <StudentReport t={t} locale={locale} report={report} />
    </>
  );
}
