"use client";

import { Check, Eye, EyeOff, ExternalLink, Hourglass, Link2, Lock, RefreshCw, Send, Star } from "lucide-react";
import { useState, useTransition } from "react";
import { WorkThumb } from "@/components/works/WorkThumb";
import { format } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { cancelPortfolioRequest, closeOwnPortfolio, renewPortfolioLink, requestPortfolio, setFeaturedWork, setWorkHidden } from "@/lib/portfolio-actions";

type T = Dictionary["portfolio"];

/** Where the page stands (asked, open, closed), the link and the ways to share it. */
export function PortfolioLinkCard({
  t,
  state,
  url,
}: {
  t: T;
  state: { exists: boolean; isPublic: boolean; requestedOn: string | null; wasOpened: boolean; views: number };
  url: string | null;
}) {
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const run = (action: () => Promise<unknown>) => start(async () => void (await action()));

  if (!state.isPublic)
    return (
      <section className="card">
        {state.exists && <p className="mb-3 flex items-center gap-2 font-extrabold text-muted">
          <Lock size={18} />
          {t.off}
        </p>}
        {state.requestedOn ? (
          <>
            <p className="flex items-start gap-2 font-semibold">
              <Hourglass size={18} className="mt-0.5 shrink-0 text-primary" />
              {format(t.requested, { date: state.requestedOn })}
            </p>
            <button type="button" disabled={pending} onClick={() => run(cancelPortfolioRequest)} className="btn mt-4 border border-border bg-surface">
              {t.cancelRequest}
            </button>
          </>
        ) : (
          <>
            <p className="text-sm text-muted">{t.requestHint}</p>
            <button type="button" disabled={pending} onClick={() => run(requestPortfolio)} className="cta mt-4">
              <Send size={18} />
              {state.wasOpened ? t.requestAgain : t.request}
            </button>
          </>
        )}
        <p className="mt-4 text-xs text-muted">{t.privacy}</p>
      </section>
    );

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt(t.copy, url);
    }
  };
  const telegram = url ? `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(t.shareText)}` : "";

  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 font-extrabold text-success">
          <span className="size-2.5 rounded-full bg-success" />
          {t.on}
        </p>
        <button
          type="button"
          disabled={pending}
          onClick={() => window.confirm(t.closeConfirm) && run(closeOwnPortfolio)}
          className="btn border border-border bg-surface"
        >
          <Lock size={16} />
          {t.close}
        </button>
      </div>

      {url && (
        <>
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2.5">
            <Link2 size={18} className="shrink-0 text-muted" />
            <span className="min-w-0 flex-1 truncate font-mono text-sm" title={url}>
              {url.replace(/^https?:\/\//, "")}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={copy} className="btn btn-primary">
              {copied ? <Check size={18} /> : <Link2 size={18} />}
              {copied ? t.copied : t.copy}
            </button>
            <a href={telegram} target="_blank" rel="noopener noreferrer" className="btn border border-border bg-surface">
              <Send size={18} />
              {t.telegram}
            </a>
            <a href={url} target="_blank" rel="noopener" className="btn border border-border bg-surface">
              <ExternalLink size={18} />
              {t.view}
            </a>
          </div>
        </>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm">
        <span className="flex items-center gap-1.5 font-semibold text-muted">
          <Eye size={16} />
          {format(t.views, { count: state.views })}
        </span>
        <button
          type="button"
          disabled={pending}
          onClick={() => window.confirm(t.renewConfirm) && run(renewPortfolioLink)}
          className="flex items-center gap-1.5 font-bold text-muted hover:text-foreground"
        >
          <RefreshCw size={15} />
          {t.renew}
        </button>
      </div>
      <p className="mt-3 text-xs text-muted">{t.privacy}</p>
    </section>
  );
}

export type ManagedWork = { assignmentId: string; title: string; place: string; html: string; css: string; js: string };

/** Every accepted work: show or hide it, and pick the main one. */
export function PortfolioWorkList({
  t,
  works,
  hidden,
  featuredId,
  autoFeaturedId,
}: {
  t: T;
  works: ManagedWork[];
  hidden: string[];
  featuredId: string | null;
  autoFeaturedId: string | null;
}) {
  const [pending, start] = useTransition();
  const run = (action: () => Promise<unknown>) => start(async () => void (await action()));
  const hiddenSet = new Set(hidden);

  return (
    <section className="card">
      <h2 className="text-lg font-extrabold">{t.worksTitle}</h2>
      <p className="mb-4 mt-1 text-sm text-muted">{works.length ? t.worksHint : t.worksEmpty}</p>
      <ul className={`grid gap-3 sm:grid-cols-2 xl:grid-cols-3 ${pending ? "opacity-70" : ""}`}>
        {works.map((w) => {
          const isHidden = hiddenSet.has(w.assignmentId);
          const isFeatured = featuredId === w.assignmentId;
          const isAuto = !featuredId && autoFeaturedId === w.assignmentId;
          return (
            <li
              key={w.assignmentId}
              className={`overflow-hidden rounded-xl border bg-background transition ${isFeatured || isAuto ? "border-primary" : "border-border"} ${isHidden ? "opacity-55" : ""}`}
            >
              <div className="relative aspect-[16/10] overflow-hidden border-b border-border bg-white">
                <WorkThumb html={w.html} css={w.css} js={w.js} />
                {(isFeatured || isAuto) && (
                  <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-xs font-extrabold text-white">
                    <Star size={12} className="fill-current" />
                    {isFeatured ? t.featured : t.autoFeatured}
                  </span>
                )}
              </div>
              <div className="px-3 py-2.5">
                <p className="truncate font-bold">{w.title}</p>
                <p className="truncate text-xs text-muted">{w.place}</p>
                <div className="mt-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => run(() => setWorkHidden(w.assignmentId, !isHidden))}
                    aria-pressed={!isHidden}
                    className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold ${isHidden ? "bg-surface text-muted" : "bg-success/10 text-success"}`}
                  >
                    {isHidden ? <EyeOff size={14} /> : <Eye size={14} />}
                    {isHidden ? t.hidden : t.shown}
                  </button>
                  {!isHidden && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => run(() => setFeaturedWork(isFeatured ? null : w.assignmentId))}
                      aria-pressed={isFeatured}
                      title={t.feature}
                      className={`ml-auto flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold ${isFeatured ? "bg-primary-soft text-primary" : "text-muted hover:text-primary"}`}
                    >
                      <Star size={14} className={isFeatured ? "fill-current" : ""} />
                      {isFeatured ? t.featured : t.feature}
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
