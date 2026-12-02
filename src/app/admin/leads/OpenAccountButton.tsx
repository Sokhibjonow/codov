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
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  /** Courses of active trial groups; the student joins the chosen one's trial group */
  trialCourses: { id: string; title: string }[];
  defaultCourseId?: string;
  t: Dictionary;
  /** Set once the lead has an account; the fresh password stays on screen until the page is reloaded */
  studentHref: string | null;
};

/** «Akkaunt ochish»: the temporary password appears here once and is gone after a reload. */
export function OpenAccountButton({ action, t, studentHref, trialCourses, defaultCourseId }: Props) {
  const [state, formAction] = useActionState(action, undefined);
  return (
    <form action={formAction} className="w-full space-y-3">
      {state?.credentials?.length ? (
        <CredentialsView credentials={state.credentials} t={t} />
      ) : (
        !studentHref && (
          <div className="flex flex-wrap items-end gap-3">
            {trialCourses.length > 0 ? (
              <label className="block">
                <span className="mb-1 block text-xs font-bold">{t.leads.trialCourse}</span>
                <select name="courseId" defaultValue={defaultCourseId} className="input w-auto max-w-full py-2">
                  {trialCourses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                  <option value="">{t.leads.trialNone}</option>
                </select>
              </label>
            ) : (
              <p className="w-full text-xs font-bold text-warning">{t.leads.trialNoGroups}</p>
            )}
            <SubmitButton className="btn btn-primary px-3 py-2 text-sm">
              <UserPlus size={16} />
              {t.leads.accountOpen}
            </SubmitButton>
          </div>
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
