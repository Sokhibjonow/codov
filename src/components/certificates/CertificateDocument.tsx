import { Award } from "lucide-react";
import { Logo } from "@/components/Logo";
import { format, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { formatDay } from "@/lib/format";
import { pick } from "@/lib/learning";

export type CertificateView = {
  code: string;
  studentName: string;
  courseTitleUz: string;
  courseTitleRu: string;
  lessonsCount: number;
  issuedAt: Date;
};

const tashkentDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" });

/** The certificate itself: shown in the cabinet, on the public check page and printed (A4 landscape). */
export function CertificateDocument({ cert, t, locale, verifyUrl }: { cert: CertificateView; t: Dictionary; locale: Locale; verifyUrl: string }) {
  const tc = t.certificates;
  const course = pick(locale, cert.courseTitleUz, cert.courseTitleRu);
  return (
    // print-color-adjust: browsers drop backgrounds when printing unless told to keep them
    <div
      className="certificate mx-auto w-full max-w-5xl rounded-3xl bg-gradient-to-br from-brand-light via-brand to-navy p-2.5 shadow-2xl sm:aspect-[297/210] print:h-[210mm] print:w-[297mm] print:max-w-none print:rounded-none print:p-[6mm] print:shadow-none"
      style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
    >
      {/* Always printed on cream: the logo keeps its light-theme colours in the dark theme too */}
      <div
        className="flex h-full flex-col items-center justify-between gap-6 rounded-2xl bg-[#F6F3EC] px-6 py-6 text-center text-[#141B2D] sm:px-14 sm:py-10 print:rounded-xl"
        style={{ "--logo-ink": "#141B2D", "--logo-accent": "#D9502A" } as React.CSSProperties}
      >
        <div className="flex w-full items-center justify-between">
          <Logo size={28} />
          <span className="hidden text-xs font-bold text-[#6B7488] sm:inline sm:text-sm">{tc.platform}</span>
        </div>

        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.5em] text-brand sm:text-base">{tc.kicker}</p>
          <p className="mt-3 text-xs font-semibold text-[#465270] sm:mt-5 sm:text-lg">{tc.awarded}</p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight sm:mt-2 sm:text-5xl">{cert.studentName}</p>
          <p className="mx-auto mt-2 max-w-2xl text-sm font-semibold text-[#465270] sm:mt-4 sm:text-xl">{format(tc.text, { course })}</p>
          <p className="mt-1 text-xs font-bold text-[#6B7488] sm:mt-2 sm:text-base">{format(tc.lessons, { count: cert.lessonsCount })}</p>
        </div>

        <div className="flex w-full items-end justify-between gap-4 text-left text-[10px] font-semibold text-[#465270] sm:text-sm">
          <div>
            <p className="text-[#6B7488]">{tc.issued}</p>
            <p className="font-extrabold">{formatDay(tashkentDay.format(cert.issuedAt), locale, { day: "numeric", month: "long", year: "numeric" })}</p>
          </div>
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-light to-brand text-white shadow-[0_0_0_6px_rgba(217,80,42,0.18)] sm:size-20">
            <Award className="size-6 sm:size-10" />
          </span>
          <div className="text-right">
            <p className="text-[#6B7488]">{tc.code}</p>
            <p className="font-mono font-extrabold tracking-wider">{cert.code}</p>
            <p className="break-all text-[#6B7488]">{verifyUrl.replace(/^https?:\/\//, "")}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
