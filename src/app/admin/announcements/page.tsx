import { Megaphone, Send } from "lucide-react";
import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/ActionForm";
import { PageHeader } from "@/components/PageHeader";
import { TextArea } from "@/components/ui/Field";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { telegramConfigured } from "@/lib/telegram";
import { sendAnnouncement } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDictionary();
  return { title: t.announcements.title };
}

export default async function AnnouncementsPage() {
  await requireUser("ADMIN");
  const { t, locale } = await getDictionary();
  const ta = t.announcements;

  const [groups, history, students, studentsLinked, parents, parentsLinked] = await Promise.all([
    prisma.group.findMany({ where: { isArchived: false }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.announcement.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.user.count({ where: { role: "STUDENT", isActive: true } }),
    prisma.user.count({ where: { role: "STUDENT", isActive: true, telegramChatId: { not: null } } }),
    prisma.user.count({ where: { role: "PARENT", isActive: true } }),
    prisma.user.count({ where: { role: "PARENT", isActive: true, telegramChatId: { not: null } } }),
  ]);
  const audienceLabel = { ALL: ta.audienceAll, STUDENTS: ta.audienceStudents, PARENTS: ta.audienceParents } as Record<string, string>;

  return (
    <>
      <PageHeader title={ta.title} subtitle={ta.subtitle} />

      <div className="grid items-start gap-6 lg:grid-cols-5">
        <section className="card lg:col-span-3">
          <ActionForm action={sendAnnouncement} submitLabel={ta.send}>
            <TextArea label={ta.textLabel} name="text" required maxLength={1500} rows={6} placeholder={ta.textPlaceholder} />
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-sm font-bold">{ta.audience}</span>
                <select name="audience" defaultValue="ALL" className="input">
                  <option value="ALL">{ta.audienceAll}</option>
                  <option value="STUDENTS">{ta.audienceStudents}</option>
                  <option value="PARENTS">{ta.audienceParents}</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-bold">{ta.group}</span>
                <select name="groupId" defaultValue="" className="input">
                  <option value="">{ta.allGroups}</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </ActionForm>
        </section>

        <aside className="card space-y-2 text-sm lg:col-span-2">
          <p className="flex items-center gap-2 font-extrabold">
            <Send size={18} className="text-[#229ED9]" />
            {ta.telegramTitle}
          </p>
          {telegramConfigured() ? (
            <>
              <p>{format(ta.linkedStudents, { linked: studentsLinked, total: students })}</p>
              <p>{format(ta.linkedParents, { linked: parentsLinked, total: parents })}</p>
              <p className="text-muted">{ta.telegramHint}</p>
            </>
          ) : (
            <p className="text-muted">{ta.telegramOff}</p>
          )}
        </aside>
      </div>

      <h2 className="mb-3 mt-8 text-lg font-extrabold">{ta.history}</h2>
      {history.length === 0 ? (
        <p className="text-muted">{ta.empty}</p>
      ) : (
        <ul className="space-y-3">
          {history.map((a) => (
            <li key={a.id} className="card flex gap-3">
              <Megaphone size={18} className="mt-0.5 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="whitespace-pre-line break-words">{a.text}</p>
                <p className="mt-2 text-xs text-muted">
                  {formatDateTime(a.createdAt, locale)} · {audienceLabel[a.audience] ?? a.audience}
                  {a.groupName ? ` · ${a.groupName}` : ""} · {format(ta.recipients, { count: a.recipients })}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
