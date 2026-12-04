import { CheckCircle2, ChevronRight, Clock, MessageCircleReply } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { PageHeader } from "@/components/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { formatRelative } from "@/lib/format";
import { getOpenHelp, getRecentlyClosedHelp } from "@/lib/help-data";
import { pick } from "@/lib/learning";
import { fullName } from "@/lib/users";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDictionary();
  return { title: t.help.inboxTitle };
}

const RECENT_DAYS = 14;

export default async function HelpInboxPage() {
  await requireUser("ADMIN");
  const { t, locale } = await getDictionary();
  const h = t.help;

  const [[open], recent] = await Promise.all([
    getOpenHelp(),
    getRecentlyClosedHelp(RECENT_DAYS),
  ]);

  return (
    <>
      <PageHeader title={h.inboxTitle} />

      <section className="card mb-6">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold">
          {h.inboxOpen}
          {open.length > 0 && <Badge tone="danger">{open.length}</Badge>}
        </h2>
        {open.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">{h.inboxEmpty}</p>
        ) : (
          <ul className="-mx-2 divide-y divide-border">
            {open.map((q) => {
              const name = fullName(q.student);
              return (
                <li key={q.id}>
                  <Link href={`/admin/help/${q.id}`} className="flex items-start gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-background">
                    <Avatar name={name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">
                        {name}
                        <span className="font-normal text-muted"> · {q.assignment ? pick(locale, q.assignment.titleUz, q.assignment.titleRu) : h.general}</span>
                      </p>
                      <p className="line-clamp-2 text-sm">{q.message || <span className="text-muted">{h.noMessage}</span>}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                        <Badge tone="accent">{h.topics[q.topic]}</Badge>
                        {q.testsTotal ? <Badge>{format(h.tests, { passed: q.testsPassed ?? 0, total: q.testsTotal })}</Badge> : null}
                        <span className="flex items-center gap-1 text-muted">
                          <Clock size={12} />
                          {formatRelative(q.createdAt.toISOString(), locale)}
                        </span>
                      </div>
                    </div>
                    <ChevronRight size={18} className="mt-2 shrink-0 text-muted" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {recent.length > 0 && (
        <section className="card">
          <h2 className="mb-3 text-lg font-extrabold">{h.inboxDone}</h2>
          <ul className="-mx-2 divide-y divide-border">
            {recent.map((q) => {
              const name = fullName(q.student);
              const answered = q.status === "ANSWERED";
              return (
                <li key={q.id}>
                  <Link href={`/admin/help/${q.id}`} className="flex items-start gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-background">
                    <span className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full ${answered ? "bg-success/10 text-success" : "bg-background text-muted"}`}>
                      {answered ? <MessageCircleReply size={16} /> : <CheckCircle2 size={16} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">
                        {name}
                        <span className="font-normal text-muted"> · {q.assignment ? pick(locale, q.assignment.titleUz, q.assignment.titleRu) : h.general}</span>
                      </p>
                      <p className="line-clamp-1 text-sm text-muted">
                        {answered ? q.answer : q.answeredById ? h.resolvedByTeacher : h.resolvedByStudent}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-muted">{formatRelative((q.answeredAt ?? q.createdAt).toISOString(), locale)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
