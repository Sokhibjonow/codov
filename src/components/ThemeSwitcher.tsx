"use client";

import { Moon, Sun, type LucideIcon } from "lucide-react";
import { useSyncExternalStore } from "react";
import { THEME_COOKIE, themeModes, type ThemeMode } from "@/lib/theme";

type Labels = { label: string; light: string; dark: string };

const ICONS: Record<ThemeMode, LucideIcon> = { light: Sun, dark: Moon };

declare global {
  interface Window {
    __applyTheme?: () => void;
  }
}

/** Remembers the choice for a year and applies it right away. */
function saveTheme(mode: ThemeMode) {
  document.cookie = `${THEME_COOKIE}=${mode}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  window.__applyTheme?.();
}

// The theme actually shown, read from <html data-theme> (set by the inline theme script)
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}
const currentTheme = () => (document.documentElement.dataset.theme as ThemeMode | undefined) ?? null;

/** Sun / moon switch. Until the user picks one, the site follows the device setting. */
/** `quiet`: the public site keeps coral for the sign-up button only, so the active option is neutral and larger */
export function ThemeSwitcher({ initial, labels, quiet = false }: { initial: ThemeMode | null; labels: Labels; quiet?: boolean }) {
  const mode = useSyncExternalStore(subscribe, currentTheme, () => initial);

  return (
    <div role="group" aria-label={labels.label} className="inline-flex rounded-lg border border-border bg-surface p-0.5">
      {themeModes.map((option) => {
        const Icon = ICONS[option];
        return (
          <button
            key={option}
            type="button"
            onClick={() => saveTheme(option)}
            aria-pressed={option === mode}
            aria-label={labels[option]}
            title={labels[option]}
            className={`rounded-md transition-colors ${quiet ? "min-h-11 min-w-11 px-2.5" : "px-2 py-1"} ${
              option === mode
                ? quiet
                  ? "bg-foreground/10 text-foreground"
                  : "bg-primary text-on-color"
                : quiet
                  ? "text-muted hover:text-foreground"
                  : "text-muted hover:bg-primary-soft hover:text-primary"
            }`}
          >
            <Icon size={quiet ? 16 : 14} />
          </button>
        );
      })}
    </div>
  );
}

type ViewTransitionDocument = Document & { startViewTransition?: (update: () => void) => unknown };

/**
 * Public site: one round button. The sun turns into the moon, and where the browser can, the new theme
 * spreads over the page in a circle from the button (see ::view-transition in landing.css).
 */
export function ThemeToggle({ initial, labels }: { initial: ThemeMode | null; labels: Labels }) {
  const mode = useSyncExternalStore(subscribe, currentTheme, () => initial) ?? "light";
  const next: ThemeMode = mode === "dark" ? "light" : "dark";

  const toggle = (event: React.MouseEvent<HTMLButtonElement>) => {
    const doc = document as ViewTransitionDocument;
    if (!doc.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      saveTheme(next);
      return;
    }
    const box = event.currentTarget.getBoundingClientRect();
    document.documentElement.style.setProperty("--vt-x", `${box.left + box.width / 2}px`);
    document.documentElement.style.setProperty("--vt-y", `${box.top + box.height / 2}px`);
    doc.startViewTransition(() => saveTheme(next));
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={labels[next]}
      title={labels[next]}
      className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface text-foreground transition-colors hover:border-foreground/40"
    >
      <Sun
        size={19}
        className={`absolute transition-all duration-300 ${mode === "light" ? "rotate-0 scale-100 opacity-100" : "rotate-90 scale-50 opacity-0"}`}
      />
      <Moon
        size={18}
        className={`absolute transition-all duration-300 ${mode === "dark" ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0"}`}
      />
    </button>
  );
}
