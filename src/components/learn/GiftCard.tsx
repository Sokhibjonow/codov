import { Download, Gift as GiftIcon } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { giftHref, type Gift } from "@/lib/gifts";
import { pick } from "@/lib/learning";

/** The gift promised in the videos, with a direct download: one slim row, so it never pushes the lessons down. */
export function GiftCard({ gift, t, locale }: { gift: Gift; t: Dictionary["gift"]; locale: Locale }) {
  return (
    <section className="card mb-4 flex items-center gap-3 px-4 py-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
        <GiftIcon size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-primary">{t.badge}</p>
        <p className="truncate font-extrabold">{pick(locale, gift.titleUz, gift.titleRu)}</p>
      </div>
      <a href={giftHref(gift, locale)} download className="btn btn-ghost shrink-0 px-3 py-1.5 text-sm text-primary" title={t.text}>
        <Download size={16} />
        <span className="hidden sm:inline">{t.download}</span>
      </a>
    </section>
  );
}
