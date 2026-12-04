"use client";

import { useActionState } from "react";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { setPasswordFromTelegram } from "./actions";

type Props = { token: string; t: Dictionary["auth"]["newPassword"]; expired: string };

export function TelegramPasswordForm({ token, t, expired }: Props) {
  const [state, action, pending] = useActionState(setPasswordFromTelegram, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold">{t.password}</span>
        <input name="password" type="password" required minLength={6} autoComplete="new-password" className="input" />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold">{t.repeat}</span>
        <input name="repeat" type="password" required minLength={6} autoComplete="new-password" className="input" />
      </label>
      {state && (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-bold text-danger">
          {state.error === "expired" ? expired : t.errors[state.error]}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-primary w-full py-3">
        {t.submit}
      </button>
    </form>
  );
}
