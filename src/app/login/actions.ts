"use server";

import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { forgetAttempts, limitKey, takeAttempt } from "@/lib/rate-limit-db";
import { createSession, deleteSession } from "@/lib/session";
import { nextPathFor } from "@/lib/session-token";

export type LoginState =
  | { error: "required" | "invalid" | "blocked" | "tooMany"; login: string }
  | undefined;

const credentialsSchema = z.object({
  login: z.string().trim().toLowerCase().min(1).max(64),
  password: z.string().min(1).max(200),
});

// Guessing passwords: counted in the database (every server instance together), 15 minutes back. Per login from
// any address (a botnet trying one student), and per address over any logins (one machine trying many students;
// a class behind one school address stays far below). An attempt is written before the password is checked, so
// parallel tries can't pass on one free place; a correct password takes its own attempt back.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS_PER_LOGIN = 10;
const MAX_FAILS_PER_IP = 30;

// Compared against when the login does not exist, so response time doesn't reveal valid logins
const DUMMY_HASH = bcrypt.hashSync("codov-dummy-password", 10);

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const rawLogin = String(formData.get("login") ?? "");
  const parsed = credentialsSchema.safeParse({
    login: rawLogin,
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: "required", login: rawLogin };

  const { login, password } = parsed.data;
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const [byLogin, byIp] = await Promise.all([
    takeAttempt(limitKey("login", login), MAX_FAILS_PER_LOGIN, WINDOW_MS),
    takeAttempt(limitKey("login-ip", ip), MAX_FAILS_PER_IP, WINDOW_MS),
  ]);
  if (!byLogin.ok || !byIp.ok) return { error: "tooMany", login };

  const user = await prisma.user.findUnique({ where: { login } });
  const passwordOk = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !passwordOk) return { error: "invalid", login };
  if (!user.isActive) return { error: "blocked", login };

  await forgetAttempts([byLogin.id, byIp.id]);
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await createSession({
    userId: user.id,
    role: user.role,
    sv: user.sessionVersion,
    remember: formData.get("remember") === "on",
  });
  // Back to the page that asked for the sign-in (an online lesson link), if it belongs to this role
  redirect(nextPathFor(user.role, formData.get("next")));
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
