import { Megaphone, Menu, Send } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { CookieNotice } from "@/components/CookieNotice";
import { HtmlLang } from "@/components/HtmlLang";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeSwitcher";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { OFERTA_PATHS } from "@/lib/oferta";
import { metrikaEnabled } from "@/lib/privacy";
import { CONTACTS, PRIVACY_PATH } from "@/lib/site";
import type { ThemeMode } from "@/lib/theme";
import { montserrat, poppins } from "./fonts";
import { MotionGate } from "./fx/MotionGate";
import { LanguagePill } from "./LanguagePill";
import { LoginLink } from "./LoginLink";
import { RevealOnScroll } from "./RevealOnScroll";
import { StickyCta } from "./StickyCta";
import { TrackedLink } from "./TrackedLink";
import { MetaPixel } from "./MetaPixel";
import { YandexMetrika } from "./YandexMetrika";
import "./landing.css";

export const FORM_ANCHOR = "#yozilish";

export type ShellProps = {
  t: Dictionary;
  locale: Locale;
  theme: ThemeMode | null;
  /** This page in both languages, for the language switch */
  paths: Record<Locale, string>;
  /** Which home-page blocks exist, so the menu never points at a hidden one */
  hasTeacher: boolean;
  hasReviews: boolean;
  children: ReactNode;
};

export function homePath(locale: Locale) {
  return locale === "ru" ? "/ru" : "/";
}

function InstagramIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Header, footer, the pinned phone button and the cookie strip shared by the home page and the direction pages. */
export function LandingShell({ t, locale, theme, paths, hasTeacher, hasReviews, children }: ShellProps) {
  const l = t.landing;
  const home = homePath(locale);
  const onHome = paths[locale] === home;
  // On the home page the menu scrolls; from a direction page it goes back to the home page's block
  const anchor = (id: string) => (onHome ? `#${id}` : `${home}#${id}`);
  const nav = [
    { href: anchor("directions"), label: l.nav.directions },
    hasTeacher && { href: anchor("teacher"), label: l.nav.teacher },
    hasReviews && { href: anchor("reviews"), label: l.nav.reviews },
    { href: "#faq", label: l.nav.faq },
  ].filter(Boolean) as { href: string; label: string }[];

  return (
    <div
      className={`${poppins.variable} ${montserrat.variable} landing flex min-h-screen flex-col`}
      style={{ "--font-heading": locale === "ru" ? "var(--font-montserrat)" : "var(--font-poppins)" } as React.CSSProperties}
    >
      <RevealOnScroll />
      <MotionGate />

      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 md:px-6">
          <Link href={home} aria-label="codov" className="shrink-0">
            <Logo size={28} />
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-bold text-muted lg:flex">
            {nav.map((item) => (
              <a key={item.href} href={item.href} className="hover:text-foreground">
                {item.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2 md:flex">
              <LanguagePill current={locale} label={t.common.language} paths={paths} />
              <ThemeToggle initial={theme} labels={t.common.theme} />
            </div>
            <LoginLink login={l.nav.login} cabinet={l.nav.cabinet} />
            {/* Solid but not coral: the first screen keeps a single coral button */}
            <TrackedLink
              href={FORM_ANCHOR}
              event="cta_click"
              place="header"
              className="btn hidden min-h-11 bg-foreground px-4 text-background hover:bg-foreground/85 lg:inline-flex"
            >
              {l.ctaShort}
            </TrackedLink>

            {/* Phones and tablets: the menu in a dropdown; on phones language and theme move into it too */}
            <details className="group relative lg:hidden">
              <summary className="btn min-h-11 min-w-11 cursor-pointer list-none border border-border px-0 [&::-webkit-details-marker]:hidden" aria-label={l.nav.menu}>
                <Menu size={20} />
              </summary>
              <div className="absolute right-0 top-full mt-2 w-64 space-y-3 rounded-2xl border border-border bg-surface p-3 shadow-xl">
                <nav className="flex flex-col">
                  {nav.map((item) => (
                    <a key={item.href} href={item.href} className="flex min-h-11 items-center rounded-lg px-3 font-bold hover:bg-background">
                      {item.label}
                    </a>
                  ))}
                </nav>
                <div className="flex items-center justify-between gap-2 border-t border-border pt-3 md:hidden">
                  <LanguagePill current={locale} label={t.common.language} paths={paths} />
                  <ThemeToggle initial={theme} labels={t.common.theme} />
                </div>
              </div>
            </details>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-border px-4 pb-20 pt-5 md:px-6 md:pb-8 md:pt-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm text-muted">
          <div className="max-w-sm">
            <Logo size={24} />
            <p className="mt-2 hidden sm:block">{l.footer}</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5">
            {CONTACTS.telegram && (
              <TrackedLink href={`https://t.me/${CONTACTS.telegram}`} event="telegram_click" place="footer" external className="inline-flex min-h-11 items-center gap-1.5 hover:text-foreground">
                <Send size={16} />@{CONTACTS.telegram}
              </TrackedLink>
            )}
            {CONTACTS.instagram && (
              <a href={CONTACTS.instagram} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 hover:text-foreground">
                <InstagramIcon size={16} />
                {l.contact.instagram}
              </a>
            )}
            {CONTACTS.channel && (
              <a href={CONTACTS.channel} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 hover:text-foreground">
                <Megaphone size={16} />
                {l.contact.channel}
              </a>
            )}
            <Link href={PRIVACY_PATH} prefetch={false} className="inline-flex min-h-11 items-center hover:text-foreground">
              {t.legal.privacy}
            </Link>
            <Link href={OFERTA_PATHS[locale]} className="inline-flex min-h-11 items-center hover:text-foreground">
              {t.legal.terms}
            </Link>
          </div>
          <p className="w-full sm:w-auto">© {new Date().getFullYear()} codov</p>
        </div>
      </footer>

      <StickyCta label={l.cta} href={FORM_ANCHOR} />
      <CookieNotice t={t.legal} analytics={metrikaEnabled()} />
      <YandexMetrika />
      <MetaPixel />
      <HtmlLang locale={locale} />
    </div>
  );
}
