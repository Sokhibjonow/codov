import { Award, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { formatDay } from "@/lib/format";
import { pick } from "@/lib/learning";
import type { CertificateView } from "./CertificateDocument";

const tashkentDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" });

/**
 * The student's certificates. `href` gives each card's link: the student opens it in the cabinet,
 * parents and the teacher open the public check page.
 */
export function CertificateList({
  t,
  locale,
  items,
  href,
  showEmpty = false,
}: {
  t: Dictionary;
  locale: Locale;
  items: (CertificateView & { id: string })[];
  href: (c: CertificateView & { id: string }) => string;
  showEmpty?: boolean;
}) {
  const tc = t.certificates;
  if (items.length === 0 && !showEmpty) return null;
  return (
    <section className="card">
      <h2 className="flex items-center gap-2 text-lg font-extrabold">
        <Award size={20} className="text-primary" />
        {tc.title}
      </h2>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-muted">
          {tc.empty} {tc.hint}
        </p>
      ) : (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {items.map((c) => (
            <li key={c.id}>
              <Link href={href(c)} className="flex items-center gap-3 rounded-xl border border-border bg-background p-3 transition hover:border-primary">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-light to-brand text-white">
                  <Award size={22} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-extrabold">{pick(locale, c.courseTitleUz, c.courseTitleRu)}</span>
                  <span className="block text-xs text-muted">
                    {formatDay(tashkentDay.format(c.issuedAt), locale, { day: "numeric", month: "long", year: "numeric" })} · {c.code}
                  </span>
                </span>
                <ChevronRight size={18} className="text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
