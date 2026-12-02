"use client";

import { useState } from "react";
import { setLocale } from "@/i18n/actions";
import { locales, type Locale } from "@/i18n/config";

/**
 * Public site language switch: a capsule with a thumb that slides to the chosen language while the page
 * reloads at that language's address of the same page.
 */
export function LanguagePill({ current, label, paths }: { current: Locale; label: string; paths: Record<Locale, string> }) {
  const [picked, setPicked] = useState(current);
  const index = locales.indexOf(picked);

  return (
    <form action={setLocale} aria-label={label} className="relative flex h-11 shrink-0 items-center rounded-full border border-border bg-surface p-1">
      <input type="hidden" name="public" value="1" />
      {locales.map((locale) => (
        <input key={locale} type="hidden" name={`path_${locale}`} value={paths[locale]} />
      ))}
      <span
        aria-hidden="true"
        className="absolute bottom-1 left-1 top-1 w-11 rounded-full bg-foreground transition-transform duration-300 ease-[cubic-bezier(0.3,1.3,0.5,1)]"
        style={{ transform: `translateX(${index * 100}%)` }}
      />
      {locales.map((locale) => (
        <button
          key={locale}
          type="submit"
          name="locale"
          value={locale}
          aria-pressed={locale === current}
          onClick={() => setPicked(locale)}
          className={`relative z-10 h-full w-11 rounded-full text-sm font-extrabold uppercase tracking-wide transition-colors duration-300 ${
            locale === picked ? "text-background" : "text-muted hover:text-foreground"
          }`}
        >
          {locale}
        </button>
      ))}
    </form>
  );
}
