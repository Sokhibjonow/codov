"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { PRIVACY_PATH } from "@/lib/site";

const COOKIE = "codov_cookies";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const dismissed = () => document.cookie.split("; ").some((c) => c.startsWith(`${COOKIE}=`));

function dismiss() {
  document.cookie = `${COOKIE}=1; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  listeners.forEach((l) => l());
}

/**
 * Tells first-time visitors which cookies the site uses. Only necessary cookies exist, so this is a notice,
 * not a consent banner: a thin strip at the bottom that also goes away after the first scroll.
 */
/** `analytics`: Yandex Metrica runs on this page, so the strip names it */
export function CookieNotice({ t, analytics = false }: { t: Dictionary["legal"]; analytics?: boolean }) {
  // On the server and before hydration the notice stays hidden, so it never flashes for those who closed it
  const hidden = useSyncExternalStore(subscribe, dismissed, () => true);

  useEffect(() => {
    if (hidden) return;
    const onScroll = () => {
      if (window.scrollY > 40) dismiss();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [hidden]);

  if (hidden) return null;

  return (
    <div
      role="region"
      aria-label="Cookie"
      className="fixed inset-x-0 bottom-0 z-50 flex max-h-16 items-center gap-3 border-t border-border bg-surface px-4 py-2 text-xs shadow-[0_-4px_16px_rgb(0_0_0/0.08)] sm:justify-center"
    >
      <p className="line-clamp-2 min-w-0 flex-1 sm:flex-none">
        {analytics ? t.cookieShortAnalytics : t.cookieShort}{" "}
        <Link href={PRIVACY_PATH} prefetch={false} className="font-bold underline underline-offset-2">
          {t.cookieMore}
        </Link>
      </p>
      <button type="button" onClick={dismiss} className="min-h-11 shrink-0 rounded-lg border border-border px-3 font-bold hover:bg-background">
        {t.cookieOk}
      </button>
    </div>
  );
}
