import { Bot, Inbox, MessageCircle, Phone, Trash2 } from "lucide-react";
import Link from "next/link";
import { ActionForm } from "@/components/admin/ActionForm";
import { PageHeader } from "@/components/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { Lead } from "@/generated/prisma/client";
import { format } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { daysAgo, formatDateTime } from "@/lib/format";
import { LEAD_STATUSES } from "@/lib/leads";
import { formatPhone } from "@/lib/phone";
import { botStatus } from "@/lib/telegram";
import { getTrialCourses, type TrialCourse } from "@/lib/trial";
import { connectTelegramBot, deleteLead, openLeadAccount, setLeadStatus, setTrialTime } from "./actions";
import { OpenAccountButton } from "./OpenAccountButton";

type Status = (typeof LEAD_STATUSES)[number];

const STATUS_TONE: Record<Status, "primary" | "neutral" | "accent" | "success" | "danger"> = {
  NEW: "primary",
  CONTACTED: "neutral",
  BOOKED: "accent",
  CAME: "accent",
  PAID: "success",
  REJECTED: "danger",
};

/** «2026-12-03T15:00» in Tashkent time, for the datetime input */
function tashkentInput(date: Date) {
  return new Date(date.getTime() + 5 * 3600_000).toISOString().slice(0, 16);
}

function leadSource(lead: Lead, t: Dictionary) {
  if (lead.source === "register") return t.leads.sourceRegister;
  const utm = [lead.utmSource, lead.utmMedium, lead.utmCampaign, lead.utmContent].filter(Boolean).join(" / ");
  if (utm) return utm;
  if (lead.referrer) {
    try {
      return new URL(lead.referrer).hostname;
    } catch {
      return lead.referrer;
    }
  }
  return t.leads.sourceDirect;
}

/** The trial course that fits the request's direction: AI → the AI course, Code → START (then JavaScript) */
function defaultTrialCourse(lead: Lead, courses: TrialCourse[]) {
  const find = (word: string) => courses.find((c) => `${c.titleUz} ${c.titleRu}`.toLowerCase().includes(word));
  if (lead.direction === "AI") return find("ai")?.id;
  if (lead.direction === "CODE") return (find("start") ?? find("javascript"))?.id;
  return courses[0]?.id;
}

function LeadRow({ lead, t, locale, trialCourses }: { lead: Lead; t: Dictionary; locale: "uz" | "ru"; trialCourses: TrialCourse[] }) {
  const status = lead.status as Status;
  const details = [
    lead.direction && t.leads.directions[lead.direction],
    lead.forWhom === "CHILD" ? format(t.leads.forChild, { age: lead.childAge ?? "?" }) : lead.forWhom === "SELF" ? t.leads.forSelf : null,
    lead.format && t.leads.formats[lead.format],
    lead.preferredTime &&
      lead.preferredTime
        .split(", ")
        .map((key) => t.leadForm.times[key as keyof Dictionary["leadForm"]["times"]] ?? key)
        .join(", "),
  ].filter(Boolean);

  return (
    <li className={`space-y-3 px-5 py-4 ${status === "REJECTED" ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-bold">
            {lead.name}
            <Badge tone={STATUS_TONE[status]}>{t.leads.status[status]}</Badge>
            {lead.isRepeat && <Badge tone="accent">{format(t.leads.repeat, { time: formatDateTime(lead.updatedAt, locale) })}</Badge>}
          </p>
          <p className="text-sm text-muted">
            <a href={`tel:${lead.phone}`} className="font-mono font-semibold text-foreground hover:text-primary">
              {formatPhone(lead.phone)}
            </a>
            {" · "}
            {/* when the request came in; a repeat shows its own time on the badge */}
            {formatDateTime(lead.createdAt, locale)}
          </p>
          {details.length > 0 && <p className="mt-1 text-sm">{details.join(" · ")}</p>}
          <p className="text-xs text-muted">
            {t.leads.source}: {leadSource(lead, t)}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <a href={`tel:${lead.phone}`} className="btn btn-ghost p-2" title={t.leads.call} aria-label={t.leads.call}>
            <Phone size={18} />
          </a>
          <a href={`https://t.me/${lead.phone}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost p-2" title="Telegram" aria-label="Telegram">
            <MessageCircle size={18} />
          </a>
          <form action={deleteLead.bind(null, lead.id)}>
            <SubmitButton className="btn btn-ghost p-2 hover:text-danger" confirmText={t.common.confirmDelete} title={t.leads.delete} aria-label={t.leads.delete}>
              <Trash2 size={18} />
            </SubmitButton>
          </form>
        </div>
      </div>

      {/* One click changes the status */}
      <div className="flex flex-wrap gap-1.5">
        {LEAD_STATUSES.map((option) => (
          <form key={option} action={setLeadStatus.bind(null, lead.id, option)}>
            <SubmitButton
              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                option === status ? "bg-foreground text-background" : "border border-border bg-surface text-muted hover:text-foreground"
              }`}
            >
              {t.leads.status[option]}
            </SubmitButton>
          </form>
        ))}
      </div>

      {(status === "CONTACTED" || status === "BOOKED") && (
        <ActionForm action={setTrialTime.bind(null, lead.id)} submitLabel={t.leads.trialSave} className="flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="mb-1 block text-xs font-bold">{t.leads.trialAt}</span>
            <input type="datetime-local" name="trialAt" required defaultValue={lead.trialAt ? tashkentInput(lead.trialAt) : undefined} className="input w-auto" />
          </label>
          <p className="w-full text-xs text-muted">{t.leads.trialHint}</p>
        </ActionForm>
      )}
      {status !== "BOOKED" && lead.trialAt && (
        <p className="text-xs text-muted">
          {t.leads.trialAt}: {formatDateTime(lead.trialAt, locale)}
        </p>
      )}

      {(lead.studentId || status === "CAME" || status === "PAID") && (
        <OpenAccountButton
          action={openLeadAccount.bind(null, lead.id)}
          t={t}
          trialCourses={trialCourses.map((c) => ({ id: c.id, title: locale === "ru" ? c.titleRu : c.titleUz }))}
          defaultCourseId={defaultTrialCourse(lead, trialCourses)}
          studentHref={lead.studentId ? `/admin/students/${lead.studentId}` : null}
        />
      )}
    </li>
  );
}

/** Trial lesson requests, newest (and freshly repeated) first, with a status filter. */
export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireUser("ADMIN");
  const { t, locale } = await getDictionary();
  const wanted = (await searchParams).status;
  const filter = LEAD_STATUSES.find((s) => s === wanted);

  const [leads, counts, trialCourses] = await Promise.all([
    prisma.lead.findMany({ where: filter ? { status: filter } : {}, orderBy: { updatedAt: "desc" }, take: 500 }),
    prisma.lead.groupBy({ by: ["status"], _count: { _all: true } }),
    getTrialCourses(),
  ]);
  const countOf = (s: Status) => counts.find((c) => c.status === s)?._count._all ?? 0;
  const newCount = countOf("NEW");
  const dayStart = daysAgo(1);
  const [bot, botUsers, botTotal, botToday, bySource] = await Promise.all([
    botStatus(),
    prisma.botUser.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.botUser.count(),
    prisma.botUser.count({ where: { createdAt: { gte: dayStart } } }),
    prisma.botUser.groupBy({ by: ["source"], _count: { _all: true }, orderBy: { _count: { source: "desc" } }, take: 12 }),
  ]);
  const chip = (active: boolean) =>
    `rounded-full px-3 py-1.5 text-sm font-bold ${active ? "bg-foreground text-background" : "border border-border bg-surface text-muted hover:text-foreground"}`;

  return (
    <>
      <PageHeader
        title={t.leads.title}
        subtitle={t.leads.subtitle}
        actions={newCount > 0 ? <Badge tone="primary">{format(t.leads.newCount, { count: newCount })}</Badge> : undefined}
      />

      <nav className="mb-4 flex flex-wrap gap-2" aria-label={t.fields.status}>
        <Link href="/admin/leads" className={chip(!filter)}>
          {t.leads.filterAll}
        </Link>
        {LEAD_STATUSES.map((s) => (
          <Link key={s} href={`/admin/leads?status=${s}`} className={chip(filter === s)}>
            {t.leads.status[s]} · {countOf(s)}
          </Link>
        ))}
      </nav>

      {leads.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 py-12 text-center text-muted">
          <Inbox size={32} />
          <p className="max-w-md">{t.leads.empty}</p>
        </div>
      ) : (
        <ul className="card divide-y divide-border p-0">
          {leads.map((lead) => (
            <LeadRow key={lead.id} lead={lead} t={t} locale={locale} trialCourses={trialCourses} />
          ))}
        </ul>
      )}

      <section className="card mt-6 p-0">
        <header className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-4">
          <Bot size={22} className="text-primary" />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-extrabold">{t.leads.botTitle}</h2>
            <p className="text-xs text-muted">{t.leads.botHint}</p>
          </div>
          <Badge tone="primary">{format(t.leads.botTotal, { count: botTotal })}</Badge>
          <Badge>{format(t.leads.botToday, { count: botToday })}</Badge>
        </header>
        <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3">
          {bot?.ok && bot.connected ? (
            <a href={`https://t.me/${bot.username}`} target="_blank" rel="noopener noreferrer" className="font-bold text-success hover:underline">
              {format(t.leads.botOn, { name: bot.username })}
            </a>
          ) : (
            <div className="min-w-0 flex-1">
              <p className="font-bold text-danger">{t.leads.botOff}</p>
              <p className="text-xs text-muted">{t.leads.botSetup}</p>
            </div>
          )}
          {bot?.ok && (
            <p className={`w-full text-xs font-bold ${bot.channelAdmin ? "text-success" : "text-danger"}`}>
              {format(bot.channelAdmin ? t.leads.botAdminOk : t.leads.botNotAdmin, { channel: bot.channel })}
            </p>
          )}
          {bot?.ok && bot.lastError && <p className="w-full text-xs text-danger">{format(t.leads.botError, { error: bot.lastError })}</p>}
          <ActionForm action={connectTelegramBot} submitLabel={bot?.ok && bot.connected ? t.leads.botReconnect : t.leads.botConnect} className="ml-auto flex flex-wrap items-center gap-3">
            {null}
          </ActionForm>
        </div>
        {bySource.length > 0 && (
          <div className="flex flex-wrap gap-2 border-b border-border px-5 py-3">
            {bySource.map((s) => (
              <span key={s.source} className="rounded-full bg-background px-3 py-1 text-sm font-bold">
                {s.source || "—"} · {s._count._all}
              </span>
            ))}
          </div>
        )}
        {botUsers.length === 0 ? (
          <p className="px-5 py-8 text-center text-muted">{t.leads.botEmpty}</p>
        ) : (
          <ul className="divide-y divide-border">
            {botUsers.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-bold">
                    {u.firstName || "—"}{" "}
                    {u.username && (
                      <a href={`https://t.me/${u.username}`} target="_blank" rel="noopener noreferrer" className="font-mono text-sm text-primary hover:underline">
                        @{u.username}
                      </a>
                    )}
                  </p>
                  <p className="text-sm text-muted">
                    {t.leads.botSource}: {u.source || "—"} · {formatDateTime(u.createdAt, locale)}
                  </p>
                </div>
                {u.instagramAt && <Badge>{t.leads.botInstagram}</Badge>}
                <Badge tone={u.giftSent ? "success" : "neutral"}>{u.giftSent ? t.leads.botGift : t.leads.botNoGift}</Badge>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
