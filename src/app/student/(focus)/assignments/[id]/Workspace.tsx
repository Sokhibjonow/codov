"use client";

import { AlertCircle, ArrowDown, ArrowLeft, BookOpen, CalendarClock, CheckCircle2, Download, Sparkles, ClipboardCheck, Hourglass, Loader2, RotateCcw, Send, Undo2, X } from "lucide-react";
import { AutotestResults } from "@/components/autotests/AutotestResults";
import { useAutotestRunner } from "@/components/autotests/useAutotestRunner";
import type { AutotestResult, AutotestRule } from "@/lib/autotests";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CodeTabsEditor } from "@/components/code/CodeTabsEditor";
import { PreviewPane } from "@/components/code/PreviewPane";
import { format, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import type { ReplaySegment } from "@/lib/integrity";
import { downloadCode } from "@/lib/export-code";
import { EDITOR_SANDBOX, type CodeFiles } from "@/lib/preview";
import { setLiveTask, updateLiveTask } from "@/components/assistant/live-task";
import { HelpButton, TaskHelpCard, useTaskHelp } from "@/components/help/StudentHelp";
import type { HelpRequestDTO } from "@/lib/help";
import { useIntegrityRecorder } from "./useIntegrityRecorder";

export type SaveStatus = "saved" | "unsaved" | "saving" | "error";

export type WorkspaceSubmission = {
  status: "SUBMITTED" | "NEEDS_REVIEW" | "ACCEPTED" | "RETURNED";
  score: number | null;
  comment: string | null;
  /** The instant AI feedback (only the tips for the student; the teacher sees the full report) */
  ai: { state: "pending" } | { state: "done"; positives: string; improvements: string[] } | null;
};

type WorkspaceProps = {
  t: Dictionary;
  locale: Locale;
  assignmentId: string;
  title: string;
  /** Latin title for the archive name (works on every system) */
  downloadName: string;
  lessonTitle: string;
  backHref: string;
  due: { label: string; overdue: boolean } | null;
  maxScore: number;
  starter: CodeFiles;
  initialCode: CodeFiles;
  submission: WorkspaceSubmission | null;
  tests: AutotestRule[];
  saveDraft: (code: CodeFiles, segment: ReplaySegment | null) => Promise<{ ok: boolean; locked?: boolean }>;
  submitWork: (
    code: CodeFiles,
    segment: ReplaySegment | null,
    autotestResults: AutotestResult[] | null,
  ) => Promise<{ ok: boolean; message?: string }>;
  description: ReactNode;
  /** The student's question to the teacher about this task, if there is one */
  initialHelp: HelpRequestDTO | null;
};

const AUTOSAVE_DELAY = 1500;
// Typing without a pause still saves this often: the teacher sees the code live during an online lesson
const AUTOSAVE_MAX_WAIT = 5000;
/** The checklist follows the code live: a moment after the student stops typing, the autotests run again */
const LIVE_CHECK_DELAY = 700;

/**
 * The task (with the full-size result the student has to build) on top,
 * the student's own editor and preview below it.
 */
export function Workspace({
  t,
  locale,
  assignmentId,
  title,
  downloadName,
  lessonTitle,
  backHref,
  due,
  maxScore,
  starter,
  initialCode,
  submission,
  tests,
  saveDraft,
  submitWork,
  description,
  initialHelp,
}: WorkspaceProps) {
  const help = useTaskHelp(initialHelp);
  const runAutotests = useAutotestRunner();
  const [testResults, setTestResults] = useState<AutotestResult[] | null>(null);
  // The task slides in next to the code, so the steps stay in sight while typing
  const [taskOpen, setTaskOpen] = useState(false);
  const [testing, setTesting] = useState(false);
  const router = useRouter();
  const [code, setCode] = useState<CodeFiles>(initialCode);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const lastSaved = useRef(JSON.stringify(initialCode));
  const dirtySince = useRef<number | null>(null);
  const recorder = useIntegrityRecorder(initialCode);

  const locked = submission !== null && submission.status !== "RETURNED";

  // The helper (bottom-left button) sees the work: it sends it along with questions and watches it for tips
  const codeRef = useRef(code);
  const lockedRef = useRef(locked);
  useEffect(() => {
    setLiveTask({
      assignmentId,
      kind: "CODE",
      locked: lockedRef.current,
      code: codeRef.current,
      testCount: tests.length,
      failing: null,
      consoleErrors: [],
      openedAt: Date.now(),
      lastEditAt: 0,
    });
    return () => setLiveTask(null);
  }, [assignmentId, tests.length]);
  useEffect(() => {
    lockedRef.current = locked;
    updateLiveTask(assignmentId, { locked });
  }, [assignmentId, locked]);
  useEffect(() => {
    codeRef.current = code;
    updateLiveTask(assignmentId, { code });
  }, [assignmentId, code]);
  useEffect(() => {
    if (testResults) updateLiveTask(assignmentId, { failing: testResults.filter((r) => !r.passed).map((r) => r.id) });
  }, [assignmentId, testResults]);

  // Live checks: the ticks and crosses next to each step follow the code as it is typed.
  // Runs can overlap (a slow one may still wait for a timer), so only the latest one is shown.
  const lastChecked = useRef<string | null>(null);
  const latestRun = useRef(0);
  useEffect(() => {
    const snapshot = JSON.stringify(code);
    if (tests.length === 0 || snapshot === lastChecked.current) return;
    const timer = setTimeout(async () => {
      lastChecked.current = snapshot;
      const run = ++latestRun.current;
      setTesting(true);
      const results = await runAutotests(code, tests);
      if (run !== latestRun.current) return;
      setTestResults(results);
      setTesting(false);
    }, LIVE_CHECK_DELAY);
    return () => clearTimeout(timer);
  }, [code, tests, runAutotests]);

  // Autosave a moment after the student stops typing
  useEffect(() => {
    const snapshot = JSON.stringify(code);
    if (locked || snapshot === lastSaved.current) return;
    dirtySince.current ??= Date.now();
    const wait = Math.max(0, Math.min(AUTOSAVE_DELAY, AUTOSAVE_MAX_WAIT - (Date.now() - dirtySince.current)));

    const timer = setTimeout(async () => {
      dirtySince.current = null;
      setSaveStatus("saving");
      try {
        const result = await saveDraft(code, recorder.snapshot());
        if (!result.ok) throw new Error("save failed");
        lastSaved.current = snapshot;
        setSaveStatus(JSON.stringify(code) === snapshot ? "saved" : "unsaved");
      } catch {
        setSaveStatus("error");
      }
    }, wait);
    return () => clearTimeout(timer);
  }, [code, locked, saveDraft, recorder]);

  useEffect(() => {
    if (saveStatus === "saved" || locked) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveStatus, locked]);

  const updateFile = (file: keyof CodeFiles, value: string) => {
    if (locked) return;
    setCode((prev) => (prev[file] === value ? prev : { ...prev, [file]: value }));
    if (value !== code[file]) {
      setSaveStatus("unsaved");
      updateLiveTask(assignmentId, { lastEditAt: Date.now() });
    }
  };

  useEffect(() => {
    if (!taskOpen) return;
    const close = (event: KeyboardEvent) => event.key === "Escape" && setTaskOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [taskOpen]);

  const passedCount = testResults?.filter((r) => r.passed).length ?? 0;
  const allPassed = testResults !== null && tests.length > 0 && passedCount === tests.length;

  const reset = () => {
    if (!window.confirm(t.assignments.resetConfirm)) return;
    setCode(starter);
    setSaveStatus("unsaved");
  };

  const submit = async () => {
    if (!window.confirm(t.submissions.submitConfirm)) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const autotestResults = tests.length > 0 ? await runAutotests(code, tests) : null;
      if (autotestResults) {
        latestRun.current++;
        setTestResults(autotestResults);
        setTesting(false);
      }
      const result = await submitWork(code, recorder.snapshot(), autotestResults);
      if (result.ok) {
        lastSaved.current = JSON.stringify(code);
        setSaveStatus("saved");
        recorder.restart(code);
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
        <a href="#workspace" className="btn btn-ghost px-2 py-2 text-sm" title={t.assignments.goToCode}>
          <ArrowDown size={16} />
          <span className="hidden lg:inline">{t.assignments.goToCode}</span>
        </a>
        <HelpButton help={help} t={t} />
        {/* The work as files for the student's own computer — also after it is submitted */}
        <button
          type="button"
          onClick={() => downloadCode(code, downloadName)}
          className="btn btn-ghost p-2"
          title={t.assignments.download}
          aria-label={t.assignments.download}
        >
          <Download size={18} />
        </button>
        {!locked && (
          <>
            <SaveIndicator status={saveStatus} t={t} />
            <button type="button" onClick={reset} className="btn btn-ghost p-2" title={t.assignments.reset} aria-label={t.assignments.reset}>
              <RotateCcw size={18} />
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={submitting}
              className={`btn btn-primary px-3 py-2 text-sm ${allPassed ? "submit-ready ring-4 ring-success/30" : ""}`}
            >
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

      {/* The task: full width so the expected result is shown at real size */}
      <section className="task-view border-b border-border bg-surface px-4 py-6 md:px-8">
        <div className="space-y-4">
          {submission && <SubmissionBanner submission={submission} maxScore={maxScore} t={t} />}
          {submission?.ai && <AiFeedback ai={submission.ai} t={t} />}
          {/* A question or the teacher's answer stays on top; the invitation to ask waits under the task */}
          {help.request && (
            <TaskHelpCard
              help={help}
              t={t}
              locale={locale}
              assignmentId={assignmentId}
              kind="code"
              snapshot={() => ({
                code: codeRef.current,
                testsPassed: tests.length > 0 && testResults ? passedCount : null,
                testsTotal: tests.length || null,
              })}
            />
          )}
          {due && (
            <p className={`flex items-center gap-1.5 text-sm font-bold md:hidden ${due.overdue ? "text-danger" : "text-muted"}`}>
              <CalendarClock size={16} />
              {due.label}
            </p>
          )}
          {description}
          {tests.length > 0 && (
            <section className="card">
              <h2 className="flex items-center gap-2 text-lg font-extrabold">
                <ClipboardCheck size={20} className="text-primary" />
                {t.autotests.listTitle}
              </h2>
              <p className="mb-3 mt-1 text-sm text-muted">{t.autotests.studentHint}</p>
              <AutotestResults t={t} locale={locale} rules={tests} results={testResults} />
            </section>
          )}
          {!help.request && (
            <TaskHelpCard
              help={help}
              t={t}
              locale={locale}
              assignmentId={assignmentId}
              kind="code"
              snapshot={() => ({
                code: codeRef.current,
                testsPassed: tests.length > 0 && testResults ? passedCount : null,
                testsTotal: tests.length || null,
              })}
            />
          )}
        </div>
      </section>

      {/* The student's own work */}
      <section id="workspace" className="scroll-mt-14">
        <div className="flex h-12 items-center gap-2 border-b border-border bg-surface px-3 sm:px-4">
          <button type="button" onClick={() => setTaskOpen(true)} className="btn btn-ghost px-2.5 py-1.5 text-sm text-foreground" aria-expanded={taskOpen}>
            <BookOpen size={16} className="text-primary" />
            {t.autotests.showTask}
          </button>
          <span className="flex-1" />
          {tests.length > 0 && (
            <button
              type="button"
              onClick={() => setTaskOpen(true)}
              className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs font-extrabold hover:bg-background"
              title={t.autotests.listTitle}
              aria-label={format(t.autotests.summary, { passed: passedCount, total: tests.length, percent: Math.round((passedCount / tests.length) * 100) })}
            >
              {testing ? <Loader2 size={14} className="animate-spin text-muted" /> : <ClipboardCheck size={14} className={allPassed ? "text-success" : "text-muted"} />}
              <span className="hidden gap-0.5 sm:flex" aria-hidden="true">
                {tests.map((rule) => {
                  const result = testResults?.find((r) => r.id === rule.id);
                  return (
                    <span
                      key={rule.id}
                      className={`h-3 w-1.5 rounded-full transition-colors ${result?.passed ? "bg-success" : result ? "bg-danger/50" : "bg-border"}`}
                    />
                  );
                })}
              </span>
              <span className={allPassed ? "text-success" : "text-muted"}>
                {passedCount}/{tests.length}
              </span>
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 lg:h-[calc(100dvh-6.5rem)] lg:grid-cols-2">
          <div className="flex h-[70vh] min-h-0 min-w-0 flex-col border-b border-border lg:h-auto lg:border-b-0 lg:border-r">
            <CodeTabsEditor code={code} onChange={updateFile} readOnly={locked} onEdit={recorder.record} className="min-h-0 flex-1" />
          </div>
          <div className="flex h-[70vh] min-h-0 min-w-0 flex-col lg:h-auto">
            <PreviewPane
              code={code}
              t={t}
              className="min-h-0 flex-1"
              sandbox={EDITOR_SANDBOX}
              onRun={() => updateLiveTask(assignmentId, { consoleErrors: [] })}
              onConsole={(level, text) => {
                if (level === "error")
                  updateLiveTask(assignmentId, (task) => ({ consoleErrors: [...task.consoleErrors.filter((e) => e !== text), text].slice(-5) }));
              }}
            />
          </div>
        </div>
      </section>

      {taskOpen && (
        <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label={t.autotests.showTask}>
          <div className="absolute inset-0 bg-navy/40" onClick={() => setTaskOpen(false)} />
          <aside className="task-drawer absolute inset-y-0 left-0 flex w-[min(40rem,100vw)] flex-col bg-surface shadow-2xl">
            <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-4">
              <BookOpen size={18} className="text-primary" />
              <h2 className="min-w-0 flex-1 truncate font-extrabold">{title}</h2>
              <button type="button" onClick={() => setTaskOpen(false)} className="btn btn-ghost p-1.5" aria-label={t.common.close}>
                <X size={18} />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6">
              {description}
              {tests.length > 0 && (
                <section className="card">
                  <h3 className="mb-3 flex items-center gap-2 font-extrabold">
                    <ClipboardCheck size={18} className="text-primary" />
                    {t.autotests.listTitle}
                  </h3>
                  <AutotestResults t={t} locale={locale} rules={tests} results={testResults} />
                </section>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

/** `reviewText` replaces the waiting message (written answers are not code). */
export function SubmissionBanner({
  submission,
  maxScore,
  t,
  reviewText = t.submissions.banner.review,
}: {
  submission: WorkspaceSubmission;
  maxScore: number;
  t: Dictionary;
  reviewText?: string;
}) {
  const view = {
    SUBMITTED: { icon: Hourglass, className: "bg-accent/15 text-warning-strong", text: reviewText },
    NEEDS_REVIEW: { icon: Hourglass, className: "bg-accent/15 text-warning-strong", text: reviewText },
    ACCEPTED: {
      icon: CheckCircle2,
      className: "bg-success/10 text-success",
      text: format(t.submissions.banner.accepted, { score: submission.score ?? "—", max: maxScore }),
    },
    RETURNED: { icon: Undo2, className: "bg-danger-soft text-danger", text: t.submissions.banner.returned },
  }[submission.status];
  const Icon = view.icon;

  return (
    <div className={`rounded-xl px-4 py-3 ${view.className}`}>
      <p className="flex items-start gap-2 font-bold">
        <Icon size={18} className="mt-0.5 shrink-0" />
        {view.text}
      </p>
      {submission.comment && (
        <div className="mt-2 rounded-lg bg-surface/70 px-3 py-2 text-sm text-foreground">
          <p className="mb-1 text-xs font-bold text-muted">{t.submissions.banner.teacherComment}</p>
          <p className="whitespace-pre-wrap">{submission.comment}</p>
        </div>
      )}
    </div>
  );
}

const AI_POLL_MS = 6_000;
const AI_POLL_LIMIT = 30;

export function AiFeedback({ ai, t }: { ai: NonNullable<WorkspaceSubmission["ai"]>; t: Dictionary }) {
  const router = useRouter();
  const pending = ai.state === "pending";

  // While the review runs, refresh the page data every few seconds (for about three minutes)
  useEffect(() => {
    if (!pending) return;
    let polls = 0;
    const timer = setInterval(() => {
      if (++polls > AI_POLL_LIMIT) clearInterval(timer);
      else router.refresh();
    }, AI_POLL_MS);
    return () => clearInterval(timer);
  }, [pending, router]);

  return (
    <section className="rounded-xl border border-primary/25 bg-primary-soft/40 px-4 py-3" aria-live="polite">
      <h2 className="flex items-center gap-2 font-extrabold text-primary">
        <Sparkles size={18} className="shrink-0" />
        {t.aiFeedback.title}
      </h2>
      {ai.state === "pending" ? (
        <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-muted">
          <Loader2 size={16} className="shrink-0 animate-spin" />
          {t.aiFeedback.pending}
        </p>
      ) : (
        <div className="mt-2 space-y-3 text-sm">
          {ai.positives.trim() && (
            <div>
              <p className="mb-1 text-xs font-bold text-success">{t.aiFeedback.positives}</p>
              <p className="whitespace-pre-wrap">{ai.positives}</p>
            </div>
          )}
          {ai.improvements.length > 0 && (
            <div>
              <p className="mb-1 text-xs font-bold text-warning-strong">{t.aiFeedback.improvements}</p>
              <ul className="list-disc space-y-1 pl-5">
                {ai.improvements.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-xs text-muted">{t.aiFeedback.note}</p>
        </div>
      )}
    </section>
  );
}

export function SaveIndicator({ status, t }: { status: SaveStatus; t: Dictionary }) {
  const content = {
    saved: { icon: <CheckCircle2 size={16} className="text-success" />, label: t.assignments.saved, className: "text-muted" },
    unsaved: { icon: <span className="size-2 rounded-full bg-accent" />, label: t.assignments.unsaved, className: "text-muted" },
    saving: { icon: <Loader2 size={16} className="animate-spin" />, label: t.assignments.saving, className: "text-muted" },
    error: { icon: <AlertCircle size={16} />, label: t.assignments.saveError, className: "text-danger" },
  }[status];

  return (
    <span className={`flex items-center gap-1.5 text-xs font-semibold ${content.className}`} role="status">
      {content.icon}
      <span className={status === "error" ? "hidden sm:inline" : "hidden xl:inline"}>{content.label}</span>
    </span>
  );
}
