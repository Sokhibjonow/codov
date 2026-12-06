"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { claimJob } from "@/lib/jobs";
import { hashPassword, MIN_PASSWORD } from "@/lib/password";
import { createSession } from "@/lib/session";
import { homePathFor } from "@/lib/session-token";
import { loginLinkFromToken, loginLinkJob } from "@/lib/telegram-link";

export type TelegramPasswordState = { error: "short" | "mismatch" | "expired" } | undefined;

/**
 * The parent came from the bot's «Kabinetga kirish» link: sets their own password and is signed in.
 * The link is spent here, not when the page opens, so a link preview can't use it up.
 * Other devices are signed out, as after any password reset.
 */
export async function setPasswordFromTelegram(_prev: TelegramPasswordState, formData: FormData): Promise<TelegramPasswordState> {
  const password = String(formData.get("password") ?? "");
  if (password.length < MIN_PASSWORD || password.length > 200) return { error: "short" };
  if (password !== String(formData.get("repeat") ?? "")) return { error: "mismatch" };

  const link = loginLinkFromToken(String(formData.get("token") ?? ""));
  const user = link ? await prisma.user.findFirst({ where: { id: link.userId, role: "PARENT", isActive: true }, select: { id: true } }) : null;
  if (!link || !user || !(await claimJob(loginLinkJob(link.signature), new Date(0)))) return { error: "expired" };

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(password),
      mustChangePassword: false,
      sessionVersion: { increment: 1 },
      lastLoginAt: new Date(),
    },
    select: { id: true, role: true, sessionVersion: true },
  });
  await createSession({ userId: updated.id, role: updated.role, sv: updated.sessionVersion, remember: true });
  redirect(homePathFor(updated.role));
}
