import { BookOpen, ClipboardList, LayoutDashboard, MessageCircle, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";
import { AssistantWidget } from "@/components/assistant/AssistantWidget";
import { AppShell } from "@/components/shell/AppShell";
import type { NavItem } from "@/components/shell/NavLinks";
import { getDictionary } from "@/i18n/server";
import { geminiConfigured } from "@/lib/ai/gemini";
import { requireUser } from "@/lib/auth";

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const user = await requireUser("STUDENT");
  const { t } = await getDictionary();

  const nav: NavItem[] = [
    { href: "/student", label: t.nav.dashboard, icon: <LayoutDashboard size={20} />, exact: true },
    { href: "/student/courses", label: t.nav.courses, icon: <BookOpen size={20} /> },
    { href: "/student/assignments", label: t.nav.assignments, icon: <ClipboardList size={20} /> },
    { href: "/student/progress", label: t.nav.progress, icon: <TrendingUp size={20} /> },
    { href: "/student/chat", label: t.nav.chat, icon: <MessageCircle size={20} /> },
  ];

  return (
    <AppShell user={user} nav={nav} tabBar>
      {children}
      {geminiConfigured() && <AssistantWidget t={t.assistant} firstName={user.firstName} />}
    </AppShell>
  );
}
