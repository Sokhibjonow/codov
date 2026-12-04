"use client";

import { Check, Copy } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { FormAlert } from "@/components/ui/Field";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import type { FormAction } from "@/lib/action-state";

type T = Dictionary["online"];

export type SlotValues = {
  id?: string;
  studentId: string;
  weekday: number;
  time: string;
  durationMin: number;
  fallbackUrl: string;
  guestLink: boolean;
};

/** Add or change one weekly slot */
export function SlotForm({
  action,
  t,
  students,
  values,
}: {
  action: FormAction;
  t: T;
  students: { id: string; name: string }[];
  values?: SlotValues;
}) {
  const [state, formAction] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-3">
      {values?.id && <input type="hidden" name="id" value={values.id} />}
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_1fr]">
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">{t.student}</span>
          <select name="studentId" className="input" defaultValue={values?.studentId ?? ""} required>
            <option value="" disabled>
              {t.pickStudent}
            </option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">{t.weekday}</span>
          <select name="weekday" className="input" defaultValue={values?.weekday ?? 1}>
            {t.weekdays.map((day, i) => (
              <option key={day} value={i + 1}>
                {day}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">{t.time}</span>
          <input name="time" type="time" className="input" defaultValue={values?.time ?? "19:15"} required />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">{t.duration}</span>
          <input name="duration" type="number" min={15} max={180} step={5} className="input" defaultValue={values?.durationMin ?? 60} />
        </label>
      </div>
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold">{t.fallback}</span>
        <input name="fallbackUrl" type="url" className="input" placeholder="https://meet.google.com/…" defaultValue={values?.fallbackUrl ?? ""} />
        <span className="mt-1 block text-xs text-muted">{t.fallbackHint}</span>
      </label>
      <label className="flex items-start gap-2">
        <input name="guestLink" type="checkbox" className="mt-1" defaultChecked={values?.guestLink ?? false} />
        <span>
          <span className="block text-sm font-bold">{t.guestLink}</span>
          <span className="block text-xs text-muted">{t.guestLinkHint}</span>
        </span>
      </label>
      {state && <FormAlert ok={state.ok} message={state.message} />}
      <SubmitButton>{values?.id ? t.save : t.add}</SubmitButton>
    </form>
  );
}

/** Recording parts left in this browser (closed tab, no internet) go out from the schedule page too */
export function ResumeUploads() {
  useEffect(() => {
    void import("@/lib/online/uploads").then(({ uploadQueue }) => uploadQueue().resume());
  }, []);
  return null;
}

export function CopyLink({ url, label, copiedLabel }: { url: string; label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn border border-border bg-surface text-sm"
      title={url}
      onClick={async () => {
        await navigator.clipboard.writeText(url).catch(() => undefined);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? <Check size={16} /> : <Copy size={16} />}
      {copied ? copiedLabel : label}
    </button>
  );
}

/** A lesson's card: topic and spare link, a new student link, cancel / bring back */
export function LessonCard({
  action,
  t,
  lesson,
}: {
  action: FormAction;
  t: T;
  lesson: { id: string; topic: string; fallbackUrl: string; status: string; sendToStudent: boolean };
}) {
  const [state, formAction] = useActionState(action, undefined);
  return (
    <form action={formAction} className="mt-3 space-y-3 border-t border-border pt-3">
      <input type="hidden" name="id" value={lesson.id} />
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold">{t.topic}</span>
        <input name="topic" className="input" maxLength={200} defaultValue={lesson.topic} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold">{t.fallback}</span>
        <input name="fallbackUrl" type="url" className="input" placeholder="https://meet.google.com/…" defaultValue={lesson.fallbackUrl} />
      </label>
      <label className="flex items-start gap-2">
        <input name="sendToStudent" type="checkbox" className="mt-1" defaultChecked={lesson.sendToStudent} />
        <span>
          <span className="block text-sm font-bold">{t.sendToStudent}</span>
          <span className="block text-xs text-muted">{t.sendToStudentHint}</span>
        </span>
      </label>
      {state && <FormAlert ok={state.ok} message={state.message} />}
      <div className="flex flex-wrap gap-2">
        <SubmitButton name="intent" value="details">
          {t.save}
        </SubmitButton>
        <SubmitButton name="intent" value="newLink" className="btn border border-border bg-surface text-sm" confirmText={t.newLinkConfirm}>
          {t.newLink}
        </SubmitButton>
        {lesson.status === "SCHEDULED" && (
          <SubmitButton name="intent" value="cancel" className="btn border border-border bg-surface text-sm text-danger" confirmText={t.cancelConfirm}>
            {t.cancelLesson}
          </SubmitButton>
        )}
        {lesson.status === "CANCELLED" && (
          <SubmitButton name="intent" value="restore" className="btn border border-border bg-surface text-sm">
            {t.restoreLesson}
          </SubmitButton>
        )}
      </div>
    </form>
  );
}
