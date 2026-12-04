import { CheckCircle2, Send } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { prisma } from "@/lib/db";
import { telegramConfigured } from "@/lib/telegram";
import { unlinkTelegram } from "@/lib/telegram-actions";
import { telegramLinkFor } from "@/lib/telegram-link";
import { RefreshOnReturn } from "./RefreshOnReturn";

/**
 * Students and parents connect the bot here: reviews, new tasks, deadlines, missed classes and the
 * weekly report then come to their Telegram. Hidden where the bot isn't set up (previews, local).
 */
export async function TelegramCard({ userId, t }: { userId: string; t: Pick<Dictionary, "telegram"> }) {
  if (!telegramConfigured()) return null;
  const tt = t.telegram;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { telegramChatId: true } });

  if (user?.telegramChatId)
    return (
      <div className="card mt-5 flex flex-wrap items-center gap-3 py-3">
        <CheckCircle2 size={20} className="shrink-0 text-success" />
        <p className="min-w-0 flex-1 text-sm">
          <span className="font-bold">{tt.linked}</span> <span className="text-muted">{tt.linkedText}</span>
        </p>
        <form action={unlinkTelegram}>
          <button type="submit" className="btn btn-ghost px-3 py-1.5 text-sm">
            {tt.unlink}
          </button>
        </form>
      </div>
    );

  return (
    <section className="card mt-5 flex flex-col gap-4 sm:flex-row sm:items-center">
      {/* Once Start is pressed in Telegram, coming back to this tab shows the card as connected */}
      <RefreshOnReturn />
      <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#229ED9] text-white">
        <Send size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="font-extrabold">{tt.title}</h2>
        <p className="mt-1 text-sm text-muted">{tt.text}</p>
      </div>
      <div className="flex flex-col items-start gap-1 sm:items-end">
        <a href={telegramLinkFor(userId)} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
          <Send size={18} />
          {tt.connect}
        </a>
        <span className="text-xs text-muted">{tt.hint}</span>
      </div>
    </section>
  );
}
