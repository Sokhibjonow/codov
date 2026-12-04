import { ArrowRight, Settings2 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { montserrat, poppins } from "@/components/landing/fonts";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { directionPath } from "@/lib/landing/directions";
import { loadPublicPortfolio } from "@/lib/portfolio";

/** The frame of a public portfolio: the codov header, the owner's shortcut to settings, and a calm invitation at the end. */
export default async function PortfolioLayout({ children, params }: { children: ReactNode; params: Promise<{ code: string }> }) {
  const { code } = await params;
  const [{ t, locale }, data, viewer] = await Promise.all([getDictionary(), loadPublicPortfolio(code), getCurrentUser()]);
  const tp = t.portfolio;
  const portfolio = data?.portfolio ?? null;
  const isOwner = portfolio !== null && viewer?.id === portfolio.userId;
  // The invitation speaks about the student's direction and leads to its page; utm tags mark the visit
  const direction = data?.direction;
  const ctaHref = direction
    ? `${directionPath(direction.slug, locale)}?utm_source=portfolio&utm_medium=student_page&utm_campaign=${direction.slug}`
    : "/";

  return (
    <div
      className={`app-shell ${poppins.variable} ${montserrat.variable} min-h-dvh bg-background`}
      style={{ "--font-heading": locale === "ru" ? "var(--font-montserrat)" : "var(--font-poppins)" } as React.CSSProperties}
    >
      {isOwner && (
        <div className="bg-primary-soft px-4 py-2 text-sm font-semibold text-primary">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <span>{tp.ownerBar}</span>
            <Link href="/student/portfolio" className="flex items-center gap-1.5 font-extrabold hover:underline">
              <Settings2 size={16} />
              {tp.ownerSettings}
            </Link>
          </div>
        </div>
      )}
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-5 md:px-8">
        <Link href="/" aria-label="codov">
          <Logo />
        </Link>
        <LanguageSwitcher current={locale} label={t.common.language} quiet />
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-10 md:px-8">{children}</main>

      {direction && (
        <footer className="mx-auto max-w-6xl px-4 pb-10 md:px-8">
          <section className="relative overflow-hidden rounded-3xl bg-[#141B2D] p-6 text-[#F6F3EC] sm:p-8 md:p-10">
            {/* Two pieces of the logo in the corner */}
            <svg viewBox="0 0 200 200" aria-hidden="true" className="absolute -right-4 -top-4 size-24 opacity-90 sm:size-36 md:size-52">
              <path d="M100 100 A100 100 0 0 1 200 0 L200 100 Z" fill="#F07A57" />
              <rect x="100" y="100" width="100" height="100" rx="50" fill="#F6F3EC" opacity="0.14" />
              <path d="M0 100 L100 100 L100 200 A100 100 0 0 1 0 100 Z" fill="#F07A57" opacity="0.35" />
            </svg>
            <div className="relative max-w-2xl pr-14 sm:pr-24 md:pr-0">
              <h2 className="text-2xl font-extrabold leading-tight md:text-3xl">{tp.cta[direction.slug]}</h2>
              <p className="mt-3 text-[#F6F3EC]/80">
                <span className="font-extrabold text-[#F6F3EC]">{direction.name}</span> · {direction.age[locale]}: {direction.result[locale]}.{" "}
                {t.landing.directions.free}.
              </p>
              <Link
                href={ctaHref}
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#F07A57] px-5 py-3 font-extrabold text-[#141B2D] transition hover:bg-[#F5957A]"
              >
                {format(tp.ctaButton, { name: direction.name })}
                <ArrowRight size={18} />
              </Link>
            </div>
          </section>
        </footer>
      )}
    </div>
  );
}
