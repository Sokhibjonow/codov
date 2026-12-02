"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { homePathFor } from "@/lib/session-token";

export type NewPasswordState = { error: "short" | "mismatch" } | undefined;

/** First login with a temporary password: the student sets their own and goes on to the cabinet. */
export async function setOwnPassword(_prev: NewPasswordState, formData: FormData): Promise<NewPasswordState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.mustChangePassword) redirect(homePathFor(user.role));

  const password = String(formData.get("password") ?? "");
  if (password.length < 6 || password.length > 200) return { error: "short" };
  if (password !== String(formData.get("repeat") ?? "")) return { error: "mismatch" };

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(password), mustChangePassword: false },
  });
  redirect(homePathFor(user.role));
}
