import { Caveat } from "next/font/google";
import { Logo } from "@/components/Logo";
import { format, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import type { CertificateDetails } from "@/lib/certificates";
import { formatDay } from "@/lib/format";
import { pick } from "@/lib/learning";
import { CodovSeal } from "./CodovSeal";

// A handwriting face for the teacher's signature
const signature = Caveat({ subsets: ["latin", "cyrillic"], weight: ["600"], display: "swap" });

export type CertificateView = {
  code: string;
  studentName: string;
  courseTitleUz: string;
  courseTitleRu: string;
  lessonsCount: number;
  issuedAt: Date;
};

const tashkentDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" });
const INK = "#141B2D";
const MUTED = "#5B6680";

/** The certificate itself: shown in the cabinet, on the public check page and printed (A4 landscape). */
export function CertificateDocument({
  cert,
  details,
  t,
  locale,
  verifyUrl,
}: {
  cert: CertificateView;
  details: CertificateDetails;
  t: Dictionary;
  locale: Locale;
  verifyUrl: string;
}) {
  const tc = t.certificates;
  const course = pick(locale, cert.courseTitleUz, cert.courseTitleRu);
  const issued = formatDay(tashkentDay.format(cert.issuedAt), locale, { day: "numeric", month: "long", year: "numeric" });
  const topics = details.topics.map((topic) => pick(locale, topic.uz, topic.ru)).filter(Boolean);

  return (
    // print-color-adjust: browsers drop backgrounds when printing unless told to keep them
    <div
      className="certificate mx-auto w-full max-w-5xl rounded-3xl bg-gradient-to-br from-brand-light via-brand to-navy p-2.5 shadow-2xl sm:aspect-[297/210] print:h-[210mm] print:w-[297mm] print:max-w-none print:rounded-none print:p-[6mm] print:shadow-none"
      style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
    >
      {/* Always printed on cream: the logo keeps its light-theme colours in the dark theme too */}
      <div
        className="relative flex h-full flex-col items-center justify-between gap-5 overflow-hidden rounded-2xl bg-[#F6F3EC] px-6 py-7 text-center sm:px-14 sm:py-10 print:rounded-xl"
        style={{ color: INK, "--logo-ink": INK, "--logo-accent": "#D9502A" } as React.CSSProperties}
      >
        {/* a double hairline frame */}
        <div aria-hidden className="pointer-events-none absolute inset-2.5 rounded-xl border border-[#D9502A]/35 sm:inset-4" />
        <div aria-hidden className="pointer-events-none absolute inset-4 rounded-lg border border-[#D9502A]/15 sm:inset-6" />

        <div className="relative flex w-full items-center justify-between">
          <Logo size={28} />
          <span className="hidden text-xs font-bold sm:inline sm:text-sm" style={{ color: MUTED }}>
            {tc.platform}
          </span>
        </div>

        <div className="relative">
          <p className="text-xs font-extrabold uppercase tracking-[0.5em] text-brand sm:text-base">{tc.kicker}</p>
          <p className="mt-3 text-xs font-semibold sm:mt-4 sm:text-lg" style={{ color: MUTED }}>
            {tc.awarded}
          </p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight sm:mt-2 sm:text-5xl">{cert.studentName}</p>
          <div aria-hidden className="mx-auto mt-3 h-0.5 w-24 rounded-full bg-gradient-to-r from-transparent via-brand to-transparent sm:mt-4 sm:w-40" />
          <p className="mx-auto mt-3 max-w-2xl text-sm font-semibold sm:mt-4 sm:text-xl" style={{ color: "#465270" }}>
            {format(tc.text, { course })}
          </p>
          <p className="mt-1 text-xs font-bold sm:text-base" style={{ color: MUTED }}>
            {format(tc.lessons, { count: cert.lessonsCount })}
          </p>
          {topics.length > 0 && (
            <div className="mt-3 sm:mt-5">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] sm:text-xs" style={{ color: MUTED }}>
                {tc.topics}
              </p>
              <ul className="mx-auto mt-1.5 flex max-w-3xl flex-wrap justify-center gap-1.5 sm:mt-2 sm:gap-2">
                {topics.map((topic) => (
                  <li key={topic} className="rounded-full border border-[#D9502A]/30 bg-white/60 px-2.5 py-0.5 text-[10px] font-bold sm:px-3 sm:py-1 sm:text-sm">
                    {topic}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="relative grid w-full grid-cols-[1fr_auto_1fr] items-end gap-3 text-[10px] font-semibold sm:gap-6 sm:text-sm">
          {/* the teacher who accepted the work, and the date */}
          <div className="text-left">
            {details.teacher && (
              <>
                <p className={`${signature.className} -mb-1 truncate text-xl leading-none text-[#1F3A8A] sm:text-4xl`}>{details.teacher}</p>
                <div className="h-px w-full max-w-[14rem] bg-[#141B2D]/40" />
                <p className="mt-1" style={{ color: MUTED }}>
                  {tc.teacher}
                </p>
              </>
            )}
            <p className="mt-2 sm:mt-3" style={{ color: MUTED }}>
              {tc.issued}
            </p>
            <p className="font-extrabold">{issued}</p>
          </div>

          <CodovSeal text={tc.seal} className="size-16 -rotate-12 opacity-90 sm:size-28" />

          {/* the QR code opens the check page */}
          <div className="flex items-end justify-end gap-2 text-right sm:gap-3">
            <div>
              <p style={{ color: MUTED }}>{tc.code}</p>
              <p className="font-mono font-extrabold tracking-wider">{cert.code}</p>
              <p className="mt-1 hidden max-w-[12rem] sm:block" style={{ color: MUTED }}>
                {tc.scan}
              </p>
              <p className="break-all" style={{ color: MUTED }}>
                {verifyUrl.replace(/^https?:\/\/(www\.)?/, "")}
              </p>
            </div>
            <div
              className="size-12 shrink-0 rounded-md bg-white p-1 sm:size-24 sm:p-1.5 [&_svg]:size-full"
              // The SVG is made on the server from our own check-page address
              dangerouslySetInnerHTML={{ __html: details.qr }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
