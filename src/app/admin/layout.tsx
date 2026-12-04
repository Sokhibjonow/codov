import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  HeartHandshake,
  Inbox,
  LayoutDashboard,
  LifeBuoy,
  Megaphone,
  MessageCircle,
  UsersRound,
  Video,
} from "lucide-react";
import type { ReactNode } from "react";
import { CodicMascot } from "@/components/assistant/CodicMascot";
import { AppShell } from "@/components/shell/AppShell";
import type { NavItem } from "@/components/shell/NavLinks";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { countOpenHelp } from "@/lib/help-data";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireUser("ADMIN");
  const [{ t }, newLeads, waiting, openHelp] = await Promise.all([
    getDictionary(),
    prisma.lead.count({ where: { status: "NEW" } }),
    prisma.submission.count({ where: { status: "NEEDS_REVIEW" } }),
    countOpenHelp(),
  ]);
  const countBadge = (n: number) =>
    n > 0 ? <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-on-color">{n}</span> : undefined;

  const nav: NavItem[] = [
    { href: "/admin", label: t.nav.dashboard, icon: <LayoutDashboard size={18} />, exact: true },
    { href: "/admin/groups", label: t.nav.groups, icon: <UsersRound size={18} /> },
    { href: "/admin/online", label: t.nav.online, icon: <Video size={18} /> },
    { href: "/admin/students", label: t.nav.students, icon: <GraduationCap size={18} /> },
    { href: "/admin/parents", label: t.nav.parents, icon: <HeartHandshake size={18} /> },
    { href: "/admin/courses", label: t.nav.courses, icon: <BookOpen size={18} /> },
    { href: "/admin/submissions", label: t.nav.submissions, icon: <ClipboardCheck size={18} />, badge: countBadge(waiting) },
    { href: "/admin/help", label: t.nav.help, icon: <LifeBuoy size={18} />, badge: countBadge(openHelp) },
    {
      href: "/admin/leads",
      label: t.nav.leads,
      icon: <Inbox size={18} />,
      badge: countBadge(newLeads),
    },
    { href: "/admin/announcements", label: t.nav.announcements, icon: <Megaphone size={18} /> },
    { href: "/admin/stats", label: t.nav.stats, icon: <BarChart3 size={18} /> },
    { href: "/admin/codic", label: t.nav.codic, icon: <CodicMascot size={20} /> },
    { href: "/admin/chat", label: t.nav.chat, icon: <MessageCircle size={18} /> },
  ];

  // Phones: the five sections a teacher opens every day; the rest stay in the menu
  const tabBar: NavItem[] = [
    { href: "/admin", label: t.nav.dashboard, icon: <LayoutDashboard size={20} />, exact: true },
    { href: "/admin/submissions", label: t.nav.reviewShort, icon: <ClipboardCheck size={20} />, badge: countBadge(waiting) },
    { href: "/admin/groups", label: t.nav.groups, icon: <UsersRound size={20} /> },
    { href: "/admin/students", label: t.nav.students, icon: <GraduationCap size={20} /> },
    { href: "/admin/leads", label: t.nav.leads, icon: <Inbox size={20} />, badge: countBadge(newLeads) },
  ];

  return (
    <AppShell user={user} nav={nav} tabBar={tabBar}>
      {children}
    </AppShell>
  );
}
