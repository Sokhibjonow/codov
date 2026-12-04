"use client";

import { CheckCircle2, Send } from "lucide-react";
import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import type { AnswerState } from "@/lib/help-actions";

type HelpAnswerFormProps = {
  t: Dictionary;
  action: (state: AnswerState, formData: FormData) => Promise<AnswerState>;
  /** Closes the question without a written answer */
  resolve: (() => Promise<void>) | null;
  initialAnswer: string | null;
};

/** The teacher's answer to a help question: written here, shown to the student next to the task. */
export function HelpAnswerForm({ t, action, resolve, initialAnswer }: HelpAnswerFormProps) {
  const h = t.help;
  const [state, formAction] = useActionState(action, undefined);
  // Controlled so an error doesn't wipe what the teacher typed
  const [answer, setAnswer] = useState(initialAnswer ?? "");

  return (
    <div className="space-y-3">
      <form action={formAction} className="space-y-3">
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">{h.replyLabel}</span>
          <textarea
            name="answer"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder={h.replyPlaceholder}
            maxLength={4000}
            rows={6}
            className="input min-h-32 resize-y"
          />
        </label>
        {state?.error && (
          <p role="alert" className="text-sm font-semibold text-danger">
            {state.error === "empty" ? h.replyEmpty : t.help.errorGeneric}
          </p>
        )}
        {state?.ok && (
          <p role="status" className="flex items-center gap-1.5 text-sm font-semibold text-success">
            <CheckCircle2 size={16} />
            {h.replySent}
          </p>
        )}
        <SubmitButton className="btn btn-primary w-full">
          <Send size={18} />
          {initialAnswer ? h.replyUpdate : h.replySend}
        </SubmitButton>
      </form>
      {resolve && (
        <form action={resolve}>
          <SubmitButton className="btn btn-ghost w-full border border-border text-sm">
            <CheckCircle2 size={16} />
            {h.resolve}
          </SubmitButton>
        </form>
      )}
    </div>
  );
}
