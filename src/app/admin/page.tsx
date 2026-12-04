import { ArrowRight, ChevronRight, Clock, LifeBuoy, PartyPopper, Phone } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/Avatar";
import { Badge } from "@/components/ui/Badge";
import { format } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { getDictionary } from "@/i18n/server";
import { appealOf } from "@/lib/ai/appeal";
import { readAiReport } from "@/lib/ai/review";
import { requireUser } from "@/lib/auth";
import { formatRelative } from "@/lib/format";
import { getOpenHelp } from "@/lib/help-data";
import { pick } from "@/lib/learning";
import { getGroupsOverview, getNewLeads, getReviewQueue, getStudentsNeedingHelp, type HelpReason } from "@/lib/teacher-home";
import { fullName } from "@/lib/users";

const AI_TONES = { PASSED: "success", NEEDS_REVIEW: "accent", SUSPECTED_AI: "danger" } as const;
const HELP_SHOWN = 6;

function reasonText(t: Dictionary, reason: HelpReason) {
  const r = t.teacherHome.reasons;
  if (reason.kind === "overdue") return format(r.overdue, { n: reason.count });
  if (reason.kind === "returned") return format(r.returned, { days: reason.days });
  if (reason.kind === "inactive") return format(r.inactive, { days: reason.days });
  return r.never;
}

/** One of the three numbers in the greeting, drawn as a piece of the codov logo. */
function Stat({ href, value, label, shape }: { href: string; value: number; label: string; shape: "square" | "quarter" | "circle" }) {
  const piece = { square: "rounded-md", quarter: "rounded-tl-[100%]", circle: "rounded-full" }[shape];
  const active = value > 0;
  return (
    <Link
      href={href}
      className={`flex min-w-0 flex-col items-start gap-2 rounded-2xl border p-3 transition hover:-translate-y-0.5 hover:shadow-lg sm:flex-row sm:items-center sm:gap-3 sm:px-4 ${
        active ? "border-primary/40 bg-surface" : "border-border bg-surface/60"
      }`}
    >
      <span aria-hidden="true" className={`size-7 shrink-0 sm:size-9 ${piece} ${active ? "bg-brand" : "bg-border"}`} />
      <span className="min-w-0">
        <span className="block text-2xl font-extrabold leading-none">{value}</span>
        <span className="mt-1 block text-xs font-semibold leading-tight text-muted">{label}</span>
      </span>
    </Link>
  );
}

function CardHeader({ title, link }: { title: string; link?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-lg font-extrabold">{title}</h2>
      {link}
    </div>
  );
}

const moreLink = (href: string, label: string) => (
  <Link href={href} className="flex shrink-0 items-center gap-1 text-sm font-bold text-primary hover:underline">
    {label}
    <ChevronRight size={16} />
  </Link>
);

export default async function AdminDashboard() {
  const user = await requireUser("ADMIN");
  const { t, locale } = await getDictionary();
  const h = t.teacherHome;

  const [[queue, waiting], help, [leads, newLeads], groups, [asks, openHelp]] = await Promise.all([
    getReviewQueue(5),
    getStudentsNeedingHelp(),
    getNewLeads(3),
    getGroupsOverview(),
    getOpenHelp(4),
  ]);
  // Students who asked for help themselves count first; the rest were noticed by the platform
  const helpIds = new Set([...asks.map((q) => q.student.id), ...help.map((s) => s.id)]);
  const allClear = waiting === 0 && newLeads === 0 && openHelp === 0;

  return (
    <>
      <section className="student-hero relative mb-5 overflow-hidden rounded-3xl border border-border p-5 sm:p-7 md:p-8">
        <div className="relative grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] lg:gap-10">
          <div className="min-w-0">
            <p className="font-semibold text-muted">{h.subtitle}</p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight md:text-4xl">{format(t.dashboard.hello, { name: user.firstName })}</h1>
            {queue[0] || asks[0] ? (
              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3">
                {queue[0] && (
                  <Link href={`/admin/submissions/${queue[0].id}`} className="cta">
                    {h.startReview}
                    <ArrowRight size={20} />
                  </Link>
                )}
                {asks[0] && (
                  <Link
                    href={`/admin/help/${asks[0].id}`}
                    className={queue[0] ? "btn min-h-12 border border-border bg-surface px-4 hover:border-primary" : "cta"}
                  >
                    <LifeBuoy size={20} className={queue[0] ? "text-warning-strong" : ""} />
                    {h.answerHelp}
                    <span className="rounded-full bg-warning px-2 py-0.5 text-xs font-extrabold text-navy">{openHelp}</span>
                  </Link>
                )}
              </div>
            ) : (
              allClear && (
                <p className="mt-6 flex items-center gap-2 text-lg font-extrabold text-success">
                  <PartyPopper size={22} className="shrink-0" />
                  {h.allClear}
                </p>
              )
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Stat href="/admin/submissions" value={waiting} label={h.statWaiting} shape="square" />
            <Stat href="/admin/leads" value={newLeads} label={h.statLeads} shape="quarter" />
            <Stat href="#help" value={helpIds.size} label={h.statHelp} shape="circle" />
          </div>
        </div>
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-5">
        <section className="card lg:col-span-3">
          <CardHeader title={h.queueTitle} link={waiting > 0 && moreLink("/admin/submissions", format(h.allQueue, { n: waiting }))} />
          {queue.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">{h.queueEmpty}</p>
          ) : (
            <ul className="-mx-2 divide-y divide-border">
              {queue.map((s) => {
                const name = fullName(s.student);
                const report = readAiReport(s.aiReport);
                const verdict = report?.verdict;
                const appeal = appealOf(report, [s.html, s.css, s.js]);
                return (
                  <li key={s.id}>
                    <Link href={`/admin/submissions/${s.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-background">
                      <Avatar name={name} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold">{name}</p>
                        <p className="truncate text-sm text-muted">{pick(locale, s.assignment.titleUz, s.assignment.titleRu)}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                          {s.autotestScore !== null && (
                            <Badge tone={s.autotestScore >= 80 ? "success" : s.autotestScore >= 50 ? "accent" : "danger"}>
                              {format(t.autotests.badge, { percent: s.autotestScore })}
                            </Badge>
                          )}
                          {appeal ? (
                            <Badge tone="danger">{t.ai.appealBadge}</Badge>
                          ) : (
                            verdict && <Badge tone={AI_TONES[verdict]}>{t.ai.verdict[verdict]}</Badge>
                          )}
                          {s.attempt > 1 && <Badge>{format(t.submissions.attempt, { n: s.attempt })}</Badge>}
                          {s.isLate && <Badge tone="danger">{t.submissions.late}</Badge>}
                          <span className="flex items-center gap-1 text-muted">
                            <Clock size={12} />
                            {format(h.submitted, { time: formatRelative(s.createdAt.toISOString(), locale) })}
                          </span>
                        </div>
                      </div>
                      <ChevronRight size={18} className="shrink-0 text-muted" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section id="help" className="card scroll-mt-20 lg:col-span-2">
          <CardHeader title={h.helpTitle} link={openHelp > asks.length && moreLink("/admin/help", format(h.allQueue, { n: openHelp }))} />
          {asks.length === 0 && help.length === 0 && <p className="py-6 text-center text-sm text-muted">{h.helpEmpty}</p>}
          {asks.length > 0 && (
            <ul className="-mx-2 mb-2 space-y-1">
              {asks.map((q) => {
                const name = fullName(q.student);
                return (
                  <li key={q.id}>
                    <Link
                      href={`/admin/help/${q.id}`}
                      className="flex items-start gap-3 rounded-xl border border-warning/40 bg-warning/10 px-2 py-2.5 transition-colors hover:border-warning"
                    >
                      <Avatar name={name} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold">
                          {name}
                          <span className="font-normal text-muted"> · {q.assignment ? pick(locale, q.assignment.titleUz, q.assignment.titleRu) : t.help.general}</span>
                        </p>
                        <p className="flex items-center gap-1 text-xs font-semibold text-warning-strong">
                          <LifeBuoy size={12} className="shrink-0" />
                          {format(h.reasons.asked, { topic: t.help.topics[q.topic] })} · {formatRelative(q.createdAt.toISOString(), locale)}
                        </p>
                        {q.message && <p className="mt-0.5 line-clamp-1 text-sm">{q.message}</p>}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {help.length > 0 && (
            <>
              <ul className="-mx-2 divide-y divide-border">
                {help.slice(0, HELP_SHOWN).map((s) => {
                  const name = fullName(s);
                  return (
                    <li key={s.id}>
                      <Link href={`/admin/students/${s.id}`} className="flex items-start gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-background">
                        <Avatar name={name} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-bold">
                            {name}
                            <span className="font-normal text-muted"> · {s.groups.join(", ")}</span>
                          </p>
                          <ul className="mt-0.5 space-y-0.5">
                            {s.reasons.map((reason) => (
                              <li key={reason.kind} className={`text-xs font-semibold ${reason.kind === "overdue" ? "text-danger" : "text-warning-strong"}`}>
                                {reasonText(t, reason)}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {help.length > HELP_SHOWN && <p className="mt-2 text-xs font-semibold text-muted">{format(h.helpMore, { n: help.length - HELP_SHOWN })}</p>}
            </>
          )}
        </section>

        <section className="lg:col-span-3">
          <h2 className="mb-3 text-lg font-extrabold">{h.groupsTitle}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {groups.map((g) => {
              const needHelp = g.studentIds.filter((id) => helpIds.has(id)).length;
              return (
                <Link key={g.id} href={`/admin/groups/${g.id}`} className="card block transition hover:-translate-y-0.5 hover:shadow-lg">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate font-extrabold">{g.name}</p>
                    {g.isTrial && <Badge>{h.trial}</Badge>}
                  </div>
                  <p className="text-sm text-muted">{format(t.groups.studentsCount, { count: g.studentIds.length })}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                    {g.waiting > 0 && <Badge tone="accent">{format(h.groupWaiting, { n: g.waiting })}</Badge>}
                    {needHelp > 0 && <Badge tone="danger">{format(h.groupHelp, { n: needHelp })}</Badge>}
                    {g.waiting === 0 && needHelp === 0 && <Badge tone="success">{h.groupCalm}</Badge>}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
        <section className="card lg:col-span-2">
          <CardHeader title={h.leadsTitle} link={newLeads > 0 && moreLink("/admin/leads", format(h.allLeads, { n: newLeads }))} />
          {leads.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">{h.leadsEmpty}</p>
          ) : (
            <ul className="-mx-2 divide-y divide-border">
              {leads.map((lead) => (
                <li key={lead.id}>
                  <Link href="/admin/leads" className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-background">
                    <Avatar name={lead.name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{lead.name}</p>
                      <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                        <span className="flex items-center gap-1">
                          <Phone size={12} />
                          {lead.phone}
                        </span>
                        {lead.direction && <span>{t.leads.directions[lead.direction]}</span>}
                        <span>{formatRelative(lead.createdAt.toISOString(), locale)}</span>
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

      </div>
    </>
  );
}
