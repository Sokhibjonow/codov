"use client";

import { AlertCircle, ArrowDown, ArrowLeft, CalendarClock, Loader2, PenLine, RotateCcw, Send } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { setLiveTask, updateLiveTask } from "@/components/assistant/live-task";
import { HelpButton, TaskHelpCard, useTaskHelp } from "@/components/help/StudentHelp";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import type { HelpRequestDTO } from "@/lib/help";
import { AiFeedback, SaveIndicator, SubmissionBanner, type SaveStatus, type WorkspaceSubmission } from "./Workspace";

type TextWorkspaceProps = {
  t: Dictionary;
  locale: Locale;
  assignmentId: string;
  title: string;
  lessonTitle: string;
  backHref: string;
  due: { label: string; overdue: boolean } | null;
  maxScore: number;
  /** The answer outline the student starts from */
  template: string;
  initialAnswer: string;
  submission: WorkspaceSubmission | null;
  saveDraft: (answer: string) => Promise<{ ok: boolean; locked?: boolean }>;
  submitAnswer: (answer: string) => Promise<{ ok: boolean; message?: string }>;
  description: ReactNode;
  initialHelp: HelpRequestDTO | null;
};

const AUTOSAVE_DELAY = 1500;
// Typing without a pause still saves this often: the teacher sees the answer live during an online lesson
const AUTOSAVE_MAX_WAIT = 5000;

/** A TEXT task (AI course): the task on top, the written answer below, autosaved like code. */
export function TextWorkspace({
  t,
  locale,
  assignmentId,
  title,
  lessonTitle,
  backHref,
  due,
  maxScore,
  template,
  initialAnswer,
  submission,
  saveDraft,
  submitAnswer,
  description,
  initialHelp,
}: TextWorkspaceProps) {
  const help = useTaskHelp(initialHelp);
  const router = useRouter();
  const [answer, setAnswer] = useState(initialAnswer);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const lastSaved = useRef(initialAnswer);
  const dirtySince = useRef<number | null>(null);
  const ta = t.textAnswer;

  const locked = submission !== null && submission.status !== "RETURNED";

  // The helper sends the draft along with questions asked on this page
  const answerRef = useRef(answer);
  useEffect(() => {
    setLiveTask({ assignmentId, kind: "TEXT", locked: false, answer: answerRef.current, testCount: 0, failing: null, consoleErrors: [], openedAt: Date.now(), lastEditAt: 0 });
    return () => setLiveTask(null);
  }, [assignmentId]);
  useEffect(() => {
    answerRef.current = answer;
    updateLiveTask(assignmentId, { answer, locked });
  }, [assignmentId, answer, locked]);

  // Autosave a moment after the student stops typing
  useEffect(() => {
    if (locked || answer === lastSaved.current) return;
    dirtySince.current ??= Date.now();
    const wait = Math.max(0, Math.min(AUTOSAVE_DELAY, AUTOSAVE_MAX_WAIT - (Date.now() - dirtySince.current)));
    const timer = setTimeout(async () => {
      dirtySince.current = null;
      setSaveStatus("saving");
      try {
        const result = await saveDraft(answer);
        if (!result.ok) throw new Error("save failed");
        lastSaved.current = answer;
        setSaveStatus("saved");
      } catch {
        setSaveStatus("error");
      }
    }, wait);
    return () => clearTimeout(timer);
  }, [answer, locked, saveDraft]);

  useEffect(() => {
    if (saveStatus === "saved" || locked) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveStatus, locked]);

  const change = (value: string) => {
    if (locked) return;
    setAnswer(value);
    setSaveStatus(value === lastSaved.current ? "saved" : "unsaved");
  };

  const reset = () => {
    if (!window.confirm(ta.resetConfirm)) return;
    change(template);
  };

  const submit = async () => {
    if (!window.confirm(t.submissions.submitConfirm)) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await submitAnswer(answer);
      if (result.ok) {
        lastSaved.current = answer;
        setSaveStatus("saved");
        router.refresh();
      } else {
        setSubmitError(result.message ?? t.submissions.submitError);
      }
    } catch {
      setSubmitError(t.submissions.submitError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-surface/95 px-2 backdrop-blur sm:px-3">
        <Link href={backHref} className="btn btn-ghost p-2" aria-label={t.common.back} title={t.common.back}>
          <ArrowLeft size={20} />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-muted">{lessonTitle}</p>
          <h1 className="truncate font-extrabold leading-tight">{title}</h1>
        </div>
        {due && (
          <span
            className={`hidden items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold md:flex ${
              due.overdue ? "bg-danger-soft text-danger" : "bg-background text-muted"
            }`}
          >
            <CalendarClock size={14} />
            {due.label}
          </span>
        )}
        <HelpButton help={help} t={t} />
        <a href="#answer" className="btn btn-ghost px-2 py-2 text-sm" title={ta.goToAnswer}>
          <ArrowDown size={16} />
          <span className="hidden lg:inline">{ta.goToAnswer}</span>
        </a>
        {!locked && (
          <>
            <SaveIndicator status={saveStatus} t={t} />
            {template && (
              <button type="button" onClick={reset} className="btn btn-ghost p-2" title={ta.reset} aria-label={ta.reset}>
                <RotateCcw size={18} />
              </button>
            )}
            <button type="button" onClick={submit} disabled={submitting} className="btn btn-primary px-3 py-2 text-sm">
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              <span className="hidden sm:inline">{submission?.status === "RETURNED" ? t.submissions.resubmit : t.submissions.submit}</span>
            </button>
          </>
        )}
      </header>

      {submitError && (
        <p role="alert" className="flex items-center gap-2 bg-danger-soft px-4 py-2 text-sm font-semibold text-danger">
          <AlertCircle size={16} />
          {submitError}
        </p>
      )}

      <div className="mx-auto max-w-4xl space-y-5 px-4 py-6 md:px-8">
        {submission && <SubmissionBanner submission={submission} maxScore={maxScore} t={t} reviewText={ta.bannerReview} />}
        {submission?.ai && <AiFeedback ai={submission.ai} t={t} />}
        {help.request && <TaskHelpCard help={help} t={t} locale={locale} assignmentId={assignmentId} kind="text" snapshot={() => ({ code: { answer }, testsPassed: null, testsTotal: null })} />}
        {due && (
          <p className={`flex items-center gap-1.5 text-sm font-bold md:hidden ${due.overdue ? "text-danger" : "text-muted"}`}>
            <CalendarClock size={16} />
            {due.label}
          </p>
        )}
        <section className="card">{description}</section>
        {!help.request && <TaskHelpCard help={help} t={t} locale={locale} assignmentId={assignmentId} kind="text" snapshot={() => ({ code: { answer }, testsPassed: null, testsTotal: null })} />}

        <section id="answer" className="scroll-mt-16 space-y-2">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <PenLine size={20} className="text-primary" />
            {ta.yourAnswer}
          </h2>
          <p className="text-sm text-muted">{ta.hint}</p>
          <textarea
            value={answer}
            onChange={(e) => change(e.target.value)}
            readOnly={locked}
            placeholder={ta.placeholder}
            maxLength={30_000}
            className="input min-h-[60vh] w-full resize-y font-sans leading-relaxed"
          />
          <p className="text-right text-xs text-muted">{answer.length} / 30 000</p>
        </section>
      </div>
    </div>
  );
}
