import { ExternalLink, Globe, Link2, Lock, Unlink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { unlinkParentChild, updateProfile } from "@/app/admin/users/actions";
import { AccessSection } from "@/components/admin/AccessSection";
import { ActionForm } from "@/components/admin/ActionForm";
import { BackLink } from "@/components/admin/BackLink";
import { FormDialog } from "@/components/admin/FormDialog";
import { ParentInviteLink } from "@/components/admin/ParentInviteLink";
import { UserFields } from "@/components/admin/UserFields";
import { Avatar } from "@/components/Avatar";
import { Badge } from "@/components/ui/Badge";
import { CheckboxList } from "@/components/ui/CheckboxList";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { CertificateList } from "@/components/certificates/CertificateList";
import { StudentReport } from "@/components/progress/StudentReport";
import { getDictionary } from "@/i18n/server";
import { getStudentReport } from "@/lib/progress";
import { requireUser } from "@/lib/auth";
import { certificateSelect } from "@/lib/certificates";
import { prisma } from "@/lib/db";
import { formatPhone, fullName } from "@/lib/users";
import { telegramConfigured } from "@/lib/telegram";
import { parentInviteTelegramName, pendingParentInvites } from "@/lib/parent-invites";
import { format } from "@/i18n/config";
import { getAcceptedWorks, getOwnPortfolio, portfolioPath } from "@/lib/portfolio";
import { pick } from "@/lib/learning";
import { closePortfolio, openPortfolio, setWorkOnLanding } from "@/lib/portfolio-actions";
import { formatDay, formatDayMonth, fromDbDate, tashkentToday } from "@/lib/format";
import { decideParentInvite, linkParent, makeParentInvite, setStudentGroups } from "../actions";
import { LinkParentFields } from "../LinkParentFields";
import { LessonAccess } from "./LessonAccess";

export default async function StudentPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser("ADMIN");
  const { id } = await params;
  const { t, locale } = await getDictionary();

  const student = await prisma.user.findFirst({
    where: { id, role: "STUDENT" },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      login: true,
      phone: true,
      isActive: true,
      lastLoginAt: true,
      groupMemberships: { select: { groupId: true } },
      parents: { select: { parent: { select: { id: true, firstName: true, lastName: true, login: true, phone: true } } } },
    },
  });
  if (!student) notFound();

  const [groups, otherParents, portfolio, parentRequests] = await Promise.all([
    prisma.group.findMany({
      where: { OR: [{ isArchived: false }, { members: { some: { userId: id } } }] },
      orderBy: { name: "asc" },
      select: { id: true, name: true, isArchived: true },
    }),
    prisma.user.findMany({
      where: { role: "PARENT", children: { none: { childId: id } } },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      select: { id: true, firstName: true, lastName: true, phone: true },
    }),
    getOwnPortfolio(id),
    pendingParentInvites(id),
  ]);
  const tp = t.portfolio;
  // «Show on the site» is offered only for an open page with the parent's consent, and only for works the
  // student hasn't hidden
  const landingAllowed = Boolean(portfolio?.isPublic && portfolio.consentAt);
  const shownWorks = landingAllowed ? (await getAcceptedWorks(id)).filter((w) => !portfolio!.hidden.includes(w.assignmentId)) : [];

  const name = fullName(student);

  return (
    <>
      <BackLink href="/admin/students" label={t.students.title} />

      <div className="mb-6 flex items-center gap-4">
        <Avatar name={name} size={56} />
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-extrabold tracking-tight md:text-3xl">{name}</h1>
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
            <span className="font-mono">{student.login}</span>
            {!student.isActive && <Badge tone="danger">{t.common.inactive}</Badge>}
          </p>
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-4 text-lg font-extrabold">{t.students.profile}</h2>
          <ActionForm action={updateProfile.bind(null, student.id)} submitLabel={t.common.save}>
            <UserFields t={t} user={student} />
          </ActionForm>
        </section>

        <section className="card">
          <h2 className="mb-4 text-lg font-extrabold">{t.fields.groups}</h2>
          <ActionForm action={setStudentGroups.bind(null, student.id)} submitLabel={t.common.save}>
            <CheckboxList
              name="groupIds"
              options={groups.map((g) => ({ value: g.id, label: g.name, hint: g.isArchived ? t.groups.archived : undefined }))}
              defaultSelected={student.groupMemberships.map((m) => m.groupId)}
              emptyText={t.groups.empty}
              searchPlaceholder={t.common.search}
            />
          </ActionForm>
        </section>

        <section className="card">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold">{t.fields.parents}</h2>
            <FormDialog
              t={t}
              title={t.students.linkParent}
              trigger={
                <>
                  <Link2 size={18} />
                  {t.students.linkParent}
                </>
              }
              triggerClassName="btn border border-border bg-surface text-sm"
              action={linkParent.bind(null, student.id)}
              submitLabel={t.students.linkParent}
            >
              <LinkParentFields
                t={t}
                parents={otherParents.map((p) => ({ id: p.id, name: fullName(p), phone: formatPhone(p.phone) }))}
              />
            </FormDialog>
          </div>

          {telegramConfigured() && (
            <div className="mb-3">
              <ParentInviteLink
                make={makeParentInvite.bind(null, student.id)}
                t={{ ...t.students, copy: t.common.copy, copied: t.common.copied }}
              />
            </div>
          )}

          {parentRequests.length > 0 && (
            <div className="mb-3 space-y-2 rounded-2xl border border-warning/40 bg-warning/10 p-3 text-sm">
              <p className="font-bold">{t.students.parentRequests}</p>
              <p className="text-xs text-muted">{t.students.parentRequestHint}</p>
              {parentRequests.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 truncate">
                    Telegram: <b>{parentInviteTelegramName(r)}</b>
                    {r.requestedAt && <span className="text-xs text-muted"> · {formatDayMonth(r.requestedAt, locale)}</span>}
                  </span>
                  <form action={decideParentInvite.bind(null, student.id, r.id, true)}>
                    <SubmitButton className="btn btn-primary px-3 py-1.5 text-sm">{t.students.parentConfirm}</SubmitButton>
                  </form>
                  <form action={decideParentInvite.bind(null, student.id, r.id, false)}>
                    <SubmitButton className="btn border border-border bg-surface px-3 py-1.5 text-sm">{t.students.parentReject}</SubmitButton>
                  </form>
                </div>
              ))}
            </div>
          )}

          {student.parents.length === 0 ? (
            <p className="text-sm text-muted">{t.students.noParents}</p>
          ) : (
            <ul className="divide-y divide-border">
              {student.parents.map(({ parent }) => (
                <li key={parent.id} className="flex items-center gap-3 py-2.5">
                  <Avatar name={fullName(parent)} size={32} />
                  <Link href={`/admin/parents/${parent.id}`} className="min-w-0 flex-1 hover:text-primary">
                    <span className="block truncate font-bold">{fullName(parent)}</span>
                    <span className="block truncate text-xs text-muted">
                      <span className="font-mono">{parent.login}</span>
                      {parent.phone && ` · ${formatPhone(parent.phone)}`}
                    </span>
                  </Link>
                  <form action={unlinkParentChild.bind(null, parent.id, student.id)}>
                    <SubmitButton className="btn btn-ghost p-2" title={t.students.unlink} aria-label={t.students.unlink}>
                      <Unlink size={16} />
                    </SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <h2 className="mb-2 text-lg font-extrabold">{tp.adminTitle}</h2>
          <p
            className={`text-sm font-semibold ${portfolio?.isPublic ? "text-success" : portfolio?.requestedAt ? "text-primary" : "text-muted"}`}
          >
            {portfolio?.isPublic
              ? format(tp.adminOn, { count: portfolio.views })
              : portfolio?.requestedAt
                ? format(tp.adminRequested, { date: formatDayMonth(portfolio.requestedAt, locale) })
                : portfolio
                  ? tp.adminOff
                  : tp.adminNone}
          </p>
          {portfolio?.consentAt && (
            <p className="mt-1 text-xs text-muted">
              {format(tp.adminConsent, {
                date: formatDay(fromDbDate(portfolio.consentAt), locale, { day: "numeric", month: "long", year: "numeric" }),
                teacher: portfolio.consentBy ? fullName(portfolio.consentBy) : "—",
              })}
            </p>
          )}
          {portfolio?.isPublic ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={portfolioPath(portfolio.code)} target="_blank" rel="noopener" className="btn border border-border bg-surface text-sm">
                <ExternalLink size={16} />
                {tp.adminOpen}
              </a>
              <form action={closePortfolio.bind(null, student.id)}>
                <SubmitButton className="btn border border-border bg-surface text-sm">
                  <Lock size={16} />
                  {tp.closeButton}
                </SubmitButton>
              </form>
            </div>
          ) : (
            <ActionForm action={openPortfolio.bind(null, student.id)} submitLabel={tp.openButton} className="mt-4 space-y-3">
              <p className="text-xs text-muted">{tp.consentHint}</p>
              <label className="flex items-start gap-2 text-sm font-semibold">
                <input type="checkbox" name="consent" required className="mt-0.5 size-4 accent-primary" />
                {tp.consentLabel}
              </label>
              <label className="block text-sm font-semibold">
                <span className="mb-1 block">{tp.consentDate}</span>
                <input type="date" name="consentAt" required defaultValue={tashkentToday()} max={tashkentToday()} className="input w-auto py-2" />
              </label>
            </ActionForm>
          )}
          {landingAllowed && (
            <div className="mt-5 border-t border-border pt-4">
              <h3 className="flex items-center gap-1.5 text-sm font-extrabold">
                <Globe size={16} />
                {tp.landingTitle}
              </h3>
              <p className="mt-1 text-xs text-muted">{tp.landingHint}</p>
              {shownWorks.length === 0 ? (
                <p className="mt-2 text-sm text-muted">{tp.landingNoWorks}</p>
              ) : (
                <ul className="mt-2 divide-y divide-border">
                  {shownWorks.map((w) => {
                    const on = portfolio!.landing.includes(w.assignmentId);
                    return (
                      <li key={w.assignmentId} className="flex items-center justify-between gap-3 py-2">
                        <span className="min-w-0 text-sm">
                          <span className="block truncate font-semibold">{pick(locale, w.assignment.titleUz, w.assignment.titleRu)}</span>
                          <span className="block truncate text-xs text-muted">{pick(locale, w.assignment.lesson.module.course.titleUz, w.assignment.lesson.module.course.titleRu)}</span>
                        </span>
                        <form action={setWorkOnLanding.bind(null, student.id, w.assignmentId, !on)}>
                          <SubmitButton
                            aria-pressed={on}
                            className={`btn shrink-0 text-xs ${on ? "bg-primary text-on-color" : "border border-border bg-surface"}`}
                          >
                            {on ? tp.landingOn : tp.landingOff}
                          </SubmitButton>
                        </form>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </section>

        <AccessSection
          t={t}
          locale={locale}
          user={student}
          deactivateHint={t.students.deactivateHint}
          deleteHint={t.students.deleteHint}
        />
      </div>

      <LessonAccess t={t} locale={locale} studentId={student.id} />

      <section className="mt-8">
        <h2 className="mb-3 text-xl font-extrabold">{t.progress.title}</h2>
        <div className="mb-4">
          <CertificateList
            t={t}
            locale={locale}
            items={await prisma.certificate.findMany({ where: { userId: student.id }, orderBy: { issuedAt: "desc" }, select: certificateSelect })}
            href={(c) => `/c/${c.code}`}
          />
        </div>
        <StudentReport t={t} locale={locale} report={await getStudentReport(student.id)} />
      </section>
    </>
  );
}
