import { Send } from "lucide-react";
import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { prisma } from "@/lib/db";
import { BOT_LINK } from "@/lib/telegram";
import { loginLinkFromToken, loginLinkJob } from "@/lib/telegram-link";
import { TelegramPasswordForm } from "../TelegramPasswordForm";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Where the bot's «Kabinetga kirish» button leads: the parent sets a password and is signed in. */
export default async function TelegramLoginPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { t } = await getDictionary();
  const tl = t.auth.telegramLogin;

  const link = loginLinkFromToken(token);
  const [user, spent] = link
    ? await Promise.all([
        prisma.user.findFirst({ where: { id: link.userId, role: "PARENT", isActive: true }, select: { firstName: true, login: true } }),
        prisma.jobRun.findUnique({ where: { name: loginLinkJob(link.signature) }, select: { name: true } }),
      ])
    : [null, null];

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center px-5 py-10">
      <Logo />
      {link && user && !spent ? (
        <>
          <h1 className="mt-8 text-3xl font-extrabold tracking-tight">{format(tl.title, { name: user.firstName })}</h1>
          <p className="mb-8 mt-2 text-muted">
            {tl.text} <span className="whitespace-nowrap">{tl.login}: <b className="font-mono text-foreground">{user.login}</b></span>
          </p>
          <TelegramPasswordForm token={token} t={t.auth.newPassword} expired={tl.expiredText} />
        </>
      ) : (
        <>
          <h1 className="mt-8 text-3xl font-extrabold tracking-tight">{tl.expiredTitle}</h1>
          <p className="mb-8 mt-2 text-muted">{tl.expiredText}</p>
          <a href={BOT_LINK} className="btn btn-primary w-full py-3">
            <Send size={18} />
            {tl.openBot}
          </a>
        </>
      )}
    </main>
  );
}
