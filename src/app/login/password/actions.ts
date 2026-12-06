"use server";

import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hashPassword, MIN_PASSWORD } from "@/lib/password";
import { homePathFor } from "@/lib/session-token";

export type NewPasswordState = { error: "short" | "mismatch" } | undefined;

/** First login with a temporary password: the student sets their own and goes on to the cabinet. */
export async function setOwnPassword(_prev: NewPasswordState, formData: FormData): Promise<NewPasswordState> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.mustChangePassword) redirect(homePathFor(user.role));

  const password = String(formData.get("password") ?? "");
  if (password.length < MIN_PASSWORD || password.length > 200) return { error: "short" };
  if (password !== String(formData.get("repeat") ?? "")) return { error: "mismatch" };

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(password), mustChangePassword: false },
  });
  redirect(homePathFor(user.role));
}
