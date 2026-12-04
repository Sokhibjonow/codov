"use client";

import { Loader2, Send, Users } from "lucide-react";
import { type ReactNode, startTransition, useActionState, useState } from "react";
import type { AnnouncementState } from "@/app/admin/announcements/actions";
import { FormAlert, TextArea } from "@/components/ui/Field";
import { format } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";

type Props = {
  action: (prev: AnnouncementState, formData: FormData) => Promise<AnnouncementState>;
  t: Dictionary["announcements"];
  groups: { id: string; name: string }[];
};

/**
 * Two steps: «Next» counts who will get it and asks to confirm; only then «Send». Any change to the
 * text or the audience hides the confirmation, so the number shown always matches what is sent.
 * «Only to me» sends a test into the teacher's own bell and Telegram chat.
 * Submitted by hand, not through `action=`: React resets a form after its action, which would wipe the text
 * between «Next» and «Send».
 */
export function AnnouncementForm({ action, t, groups }: Props) {
  const [state, formAction, pending] = useActionState(action, undefined);
  // The confirmation belongs to the state it came with; editing the form makes it stale
  const [editedAfter, setEditedAfter] = useState<AnnouncementState>(undefined);
  const confirm = state?.confirm && editedAfter !== state ? state.confirm : null;

  return (
    <form
      key={state?.sentId ?? "form"}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
        startTransition(() => formAction(data));
      }}
      onChange={() => setEditedAfter(state)}
      className="space-y-4"
    >
      <TextArea label={t.textLabel} name="text" required maxLength={1500} rows={6} placeholder={t.textPlaceholder} />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">{t.audience}</span>
          <select name="audience" defaultValue="ALL" className="input">
            <option value="ALL">{t.audienceAll}</option>
            <option value="STUDENTS">{t.audienceStudents}</option>
            <option value="PARENTS">{t.audienceParents}</option>
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">{t.group}</span>
          <select name="groupId" defaultValue="" className="input">
            <option value="">{t.allGroups}</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {state?.message && editedAfter !== state && <FormAlert ok={state.ok} message={state.message} />}

      {confirm ? (
        <div className="space-y-3 rounded-2xl border border-primary/40 bg-primary-soft/30 p-4">
          <p className="flex items-start gap-2 text-sm">
            <Users size={18} className="mt-0.5 shrink-0 text-primary" />
            <span>{format(t.confirmText, { count: confirm.count, telegram: confirm.telegram })}</span>
          </p>
          <input type="hidden" name="confirmCount" value={confirm.count} />
          <div className="flex flex-wrap gap-2">
            <Submit intent="send" pending={pending}>
              <Send size={18} />
              {format(t.confirmSend, { count: confirm.count })}
            </Submit>
            <button type="button" className="btn border border-border bg-surface" onClick={() => setEditedAfter(state)}>
              {t.edit}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Submit intent="check" pending={pending}>
            {t.next}
          </Submit>
          <Submit intent="self" pending={pending} className="btn border border-border bg-surface">
            {t.sendToMe}
          </Submit>
        </div>
      )}
    </form>
  );
}

function Submit({ intent, pending, className = "btn btn-primary", children }: { intent: string; pending: boolean; className?: string; children: ReactNode }) {
  return (
    <button type="submit" name="intent" value={intent} disabled={pending} className={className}>
      {pending && <Loader2 size={18} className="animate-spin" />}
      {children}
    </button>
  );
}
