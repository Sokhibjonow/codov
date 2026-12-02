"use client";

import { UserPlus } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { CredentialsView } from "@/components/admin/CredentialsView";
import { FormAlert } from "@/components/ui/Field";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import type { ActionState } from "@/lib/action-state";

type Props = {
  action: () => Promise<ActionState>;
  t: Dictionary;
  /** Set once the lead has an account; the fresh password stays on screen until the page is reloaded */
  studentHref: string | null;
};

/** «Akkaunt ochish»: the temporary password appears here once and is gone after a reload. */
export function OpenAccountButton({ action, t, studentHref }: Props) {
  const [state, formAction] = useActionState(action, undefined);
  return (
    <form action={formAction} className="w-full space-y-3">
      {state?.credentials?.length ? (
        <CredentialsView credentials={state.credentials} t={t} />
      ) : (
        !studentHref && (
          <SubmitButton className="btn btn-primary px-3 py-2 text-sm">
            <UserPlus size={16} />
            {t.leads.accountOpen}
          </SubmitButton>
        )
      )}
      {state && <FormAlert ok={state.ok} message={state.message} />}
      {studentHref && (
        <Link href={studentHref} className="inline-block text-sm font-bold text-primary hover:underline">
          {t.leads.student} →
        </Link>
      )}
    </form>
  );
}
