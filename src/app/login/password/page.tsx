import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { getDictionary } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { homePathFor } from "@/lib/session-token";
import { NewPasswordForm } from "./NewPasswordForm";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Shown once, right after the first login with the temporary password from the trial lesson. */
export default async function NewPasswordPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.mustChangePassword) redirect(homePathFor(user.role));
  const { t } = await getDictionary();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center px-5 py-10">
      <Logo />
      <h1 className="mt-8 text-3xl font-extrabold tracking-tight">{t.auth.newPassword.title}</h1>
      <p className="mb-8 mt-2 text-muted">{t.auth.newPassword.text}</p>
      <NewPasswordForm t={t.auth.newPassword} />
    </main>
  );
}
