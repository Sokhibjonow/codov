import { LogOut } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { logout } from "@/app/login/actions";
import { Avatar } from "@/components/Avatar";
import { ChatUnreadBadge } from "@/components/chat/ChatUnreadBadge";
import { RealtimeProvider } from "@/components/realtime/RealtimeProvider";
import { ensureUserChats, unreadTotal } from "@/lib/chat/data";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { ensureDeadlineReminders, unreadNotificationCount } from "@/lib/notifications";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { getThemeMode } from "@/lib/theme-server";
import { Logo } from "@/components/Logo";
import { montserrat, poppins } from "@/components/landing/fonts";
import { getDictionary } from "@/i18n/server";
import type { CurrentUser } from "@/lib/auth";
import { MobileNav } from "./MobileNav";
import { MobileTabBar } from "./MobileTabBar";
import { NavLinks, type NavItem } from "./NavLinks";

type AppShellProps = {
  user: CurrentUser;
  nav: NavItem[];
  children: ReactNode;
  /** Phones: the sections as a bottom tab bar — all of them (short menus), or the given few main ones */
  tabBar?: boolean | NavItem[];
};

export async function AppShell({ user, nav: items, children, tabBar = false }: AppShellProps) {
  // One wait instead of a chain: each step is a trip to the database.
  // Chats and their unread count can run together: a membership added now starts "read up to now".
  // Deadline reminders are notifications, so they go in before the bell counts them.
  const [{ locale, t }, theme, , unread, unreadNotifications] = await Promise.all([
    getDictionary(),
    getThemeMode(),
    ensureUserChats(user),
    unreadTotal(user.id),
    (user.role === "STUDENT" ? ensureDeadlineReminders(user.id) : Promise.resolve()).then(() =>
      unreadNotificationCount(user.id),
    ),
  ]);
  const fullName = `${user.firstName} ${user.lastName}`.trim();
  const home = items[0]?.href ?? "/";
  const bell = (placement: "sidebar" | "header") => (
    <NotificationBell t={{ notifications: t.notifications }} locale={locale} role={user.role} initialUnread={unreadNotifications} placement={placement} />
  );
  const nav = items.map((item) =>
    item.href.endsWith("/chat") ? { ...item, badge: <ChatUnreadBadge initial={unread} userId={user.id} /> } : item,
  );

  const account = (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <LanguageSwitcher current={locale} label={t.common.language} />
        <ThemeSwitcher initial={theme} labels={t.common.theme} />
      </div>
      <div className="flex items-center gap-3">
        <Avatar name={fullName} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{fullName}</p>
          <p className="text-xs text-muted">{t.roles[user.role]}</p>
        </div>
        <form action={logout}>
          <button type="submit" className="btn btn-ghost p-2" title={t.common.logout} aria-label={t.common.logout}>
            <LogOut size={18} />
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <RealtimeProvider polling={Boolean(process.env.VERCEL)}>
    <div
      className={`app-shell ${poppins.variable} ${montserrat.variable} min-h-screen md:flex ${tabBar ? "has-tabbar" : ""}`}
      style={{ "--font-heading": locale === "ru" ? "var(--font-montserrat)" : "var(--font-poppins)" } as React.CSSProperties}
    >
      {/* z-30: sticky makes its own layer, so without it the notifications panel would slide under the page */}
      <aside className="sticky top-0 z-30 hidden h-screen w-64 shrink-0 flex-col border-r border-border bg-surface md:flex">
        <div className="flex h-16 items-center justify-between gap-2 px-5">
          <Link href={home}>
            <Logo />
          </Link>
          {bell("sidebar")}
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-2">
          <NavLinks items={nav} />
        </nav>
        <div className="border-t border-border p-4">{account}</div>
      </aside>

      <MobileNav home={home} menuLabel={t.nav.menu} footer={account} actions={bell("header")}>
        <NavLinks items={nav} />
      </MobileNav>

      <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>

      {tabBar && <MobileTabBar items={tabBar === true ? nav : tabBar} />}
    </div>
    </RealtimeProvider>
  );
}
