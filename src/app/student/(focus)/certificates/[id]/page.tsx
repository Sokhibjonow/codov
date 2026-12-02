import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CertificateActions } from "@/components/certificates/CertificateActions";
import { CertificateDocument } from "@/components/certificates/CertificateDocument";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { certificateDetails, certificateSelect } from "@/lib/certificates";
import { prisma } from "@/lib/db";
import { pick } from "@/lib/learning";
import { SITE_URL } from "@/lib/site";

type Props = { params: Promise<{ id: string }> };

async function load(userId: string, id: string) {
  return prisma.certificate.findFirst({ where: { id, userId }, select: certificateSelect });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const user = await requireUser("STUDENT");
  const { t, locale } = await getDictionary();
  const cert = await load(user.id, (await params).id);
  return { title: cert ? `${t.certificates.kicker} · ${pick(locale, cert.courseTitleUz, cert.courseTitleRu)}` : undefined };
}

/** The student's certificate, full screen so it prints (or saves as PDF) on its own. */
export default async function StudentCertificatePage({ params }: Props) {
  const user = await requireUser("STUDENT");
  const { t, locale } = await getDictionary();
  const cert = await load(user.id, (await params).id);
  if (!cert) notFound();
  const verifyUrl = `${SITE_URL}/c/${cert.code}`;
  const details = await certificateDetails(cert, verifyUrl);

  return (
    <div className="min-h-dvh bg-background px-4 py-6 md:px-8 print:min-h-0 print:bg-white print:p-0">
      <style>{"@page { size: A4 landscape; margin: 0; }"}</style>
      <div className="mx-auto mb-6 flex max-w-5xl items-center print:hidden">
        <Link href="/student/progress" className="btn btn-ghost px-2 py-2 text-sm">
          <ArrowLeft size={18} />
          {t.common.back}
        </Link>
      </div>
      <CertificateDocument cert={cert} details={details} t={t} locale={locale} verifyUrl={verifyUrl} />
      <div className="mt-6 print:hidden">
        <CertificateActions t={t.certificates} verifyUrl={verifyUrl} />
      </div>
    </div>
  );
}
