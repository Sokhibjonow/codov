import { BadgeCheck, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CertificateDocument } from "@/components/certificates/CertificateDocument";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";
import { getDictionary } from "@/i18n/server";
import { certificateDetails, certificateSelect } from "@/lib/certificates";
import { prisma } from "@/lib/db";
import { SITE_URL } from "@/lib/site";

type Props = { params: Promise<{ code: string }> };

// Checking a certificate is for people who have its link, not for search engines
export const metadata: Metadata = { robots: { index: false, follow: false } };

const load = async (code: string) =>
  prisma.certificate.findUnique({ where: { code: code.trim().toUpperCase() }, select: certificateSelect });

/** Public check page: anyone with the link (an employer, a parent) sees that the certificate is real. */
export default async function CertificateCheckPage({ params }: Props) {
  const { t, locale } = await getDictionary();
  const { code } = await params;
  const cert = /^[A-Z0-9]{6,12}$/i.test(code) ? await load(code) : null;
  const verifyUrl = cert ? `${SITE_URL}/c/${cert.code}` : "";
  const details = cert ? await certificateDetails(cert, verifyUrl) : null;
  const tc = t.certificates;

  return (
    <div className="min-h-dvh bg-background px-4 py-6 md:px-8 print:min-h-0 print:bg-white print:p-0">
      <style>{"@page { size: A4 landscape; margin: 0; }"}</style>
      <header className="mx-auto mb-8 flex max-w-5xl items-center justify-between print:hidden">
        <Link href="/" aria-label="codov">
          <Logo />
        </Link>
        <LanguageSwitcher current={locale} label={t.common.language} />
      </header>

      {cert ? (
        <>
          <div className="mx-auto mb-6 flex max-w-5xl items-center gap-3 rounded-2xl bg-success/10 px-4 py-3 text-success print:hidden">
            <BadgeCheck size={28} className="shrink-0" />
            <div>
              <p className="font-extrabold">{tc.valid}</p>
              <p className="text-sm font-semibold">{tc.validText}</p>
            </div>
          </div>
          <CertificateDocument cert={cert} details={details!} t={t} locale={locale} verifyUrl={verifyUrl} />
        </>
      ) : (
        <div className="mx-auto mt-16 flex max-w-md flex-col items-center gap-3 text-center">
          <SearchX size={44} className="text-muted" />
          <p className="text-lg font-extrabold">{tc.notFound}</p>
          <p className="font-mono text-sm text-muted">{code}</p>
        </div>
      )}
    </div>
  );
}
