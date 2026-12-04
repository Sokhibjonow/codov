"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "./NavLinks";

/** Phones: the main sections one tap away at the bottom of the screen, like in a mobile app. */
export function MobileTabBar({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      aria-label="codov"
    >
      <ul className="flex h-16">
        {items.map((item) => {
          const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href} className="min-w-0 flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex h-full flex-col items-center justify-center gap-1 px-1 text-[11px] font-bold transition-colors ${
                  active ? "text-primary" : "text-muted hover:text-foreground"
                }`}
              >
                {active && <span aria-hidden="true" className="absolute top-0 h-1 w-8 rounded-b-full bg-brand" />}
                <span className="relative">
                  {item.icon}
                  {item.badge && <span className="absolute -right-3 -top-2 scale-90">{item.badge}</span>}
                </span>
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
