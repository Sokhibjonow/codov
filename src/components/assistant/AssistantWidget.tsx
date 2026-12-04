"use client";

import { BookOpen, Loader2, Send, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { format } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { Celebration, type Cheer } from "./Celebration";
import { CodicMascot } from "./CodicMascot";
import { getLiveTask, liveWorkPayload, useLiveTaskValue } from "./live-task";
import { useCoach, type CoachEvent } from "./useCoach";

type Labels = Dictionary["assistant"];
type LessonLink = { id: string; title: string };
/** A tip next to the button: from the helper, or the coach's own warning */
type Bubble = { id: string; text: string; lessons: LessonLink[] };
type Message = {
  id: string;
  role: "STUDENT" | "ASSISTANT";
  kind: "CHAT" | "NUDGE";
  text: string;
  lessons: LessonLink[];
  pending?: boolean;
};

const TIPS_KEY = "codov-assistant-tips";

function readTipsOn() {
  try {
    return localStorage.getItem(TIPS_KEY) !== "off";
  } catch {
    return true;
  }
}

/** Only the work on the page the question is asked from goes along with it */
function liveWorkFor(pathname: string) {
  const task = getLiveTask();
  return task && pathname.startsWith(`/student/assignments/${task.assignmentId}`) ? liveWorkPayload(task) : null;
}

const markdown: Components = {
  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="mb-2 list-disc space-y-1 pl-5 last:mb-0">{children}</ul>,
  ol: ({ children }) => <ol className="mb-2 list-decimal space-y-1 pl-5 last:mb-0">{children}</ol>,
  pre: ({ children }) => (
    <pre className="mb-2 overflow-x-auto rounded-lg bg-[#0d1117] p-3 font-mono text-xs leading-relaxed text-[#e6edf3] last:mb-0">{children}</pre>
  ),
  code: ({ children, className }) =>
    className ? <code className={className}>{children}</code> : <code className="rounded bg-background px-1 py-0.5 font-mono text-[0.85em]">{children}</code>,
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">
      {children}
    </a>
  ),
};

function Text({ text }: { text: string }) {
  return (
    <div className="break-words text-sm leading-relaxed">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdown}>
        {text}
      </ReactMarkdown>
    </div>
  );
}

function LessonLinks({ lessons, label }: { lessons: LessonLink[]; label: string }) {
  if (!lessons.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {lessons.map((lesson) => (
        <Link
          key={lesson.id}
          href={`/student/lessons/${lesson.id}`}
          aria-label={`${label}: ${lesson.title}`}
          className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-primary/30 bg-surface px-2 py-1 text-xs font-bold text-primary hover:bg-primary-soft"
        >
          <BookOpen size={13} className="shrink-0" />
          <span className="truncate">{lesson.title}</span>
        </Link>
      ))}
    </div>
  );
}

/**
 * Codic, the student's helper: a round button in the bottom-right corner opens a chat about the course material.
 * On a task page it also watches the work (see useCoach): it celebrates progress on the page itself and
 * writes short tips on its own next to the button.
 */
export function AssistantWidget({ t, firstName }: { t: Labels; firstName: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [left, setLeft] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Only read in effects and in the open panel, so the server-rendered markup is the same
  const [tipsOn, setTipsOn] = useState(readTipsOn);
  const [bubble, setBubble] = useState<Bubble | null>(null);
  const [cheer, setCheer] = useState<Cheer | null>(null);
  const eventCount = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const sentCount = useRef(0);

  const onTaskPage = useLiveTaskValue((task) => (task && !task.locked && task.kind === "CODE" ? task.assignmentId : null));

  const toggleTips = () => {
    const next = !tipsOn;
    setTipsOn(next);
    if (!next) setBubble(null);
    try {
      localStorage.setItem(TIPS_KEY, next ? "on" : "off");
    } catch {
      // private mode: the choice lasts until the page is closed
    }
  };

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/assistant", { cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json()) as { left: number; messages: Message[] };
      setMessages(data.messages);
      setLeft(data.left);
      setLoaded(true);
    } catch {
      // stays empty; the next opening tries again
    }
  }, []);

  // Newest message in view
  useEffect(() => {
    if (open) listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [open, messages]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const closeCheer = useCallback(() => setCheer(null), []);
  const onEvent = useCallback(
    (event: CoachEvent) => {
      const id = ++eventCount.current;
      const pickFrom = (list: readonly string[]) => list[id % list.length];
      switch (event.type) {
        case "tip": {
          const { nudge } = event;
          setMessages((prev) => (loaded ? [...prev, { id: nudge.id, role: "ASSISTANT", kind: "NUDGE", text: nudge.text, lessons: nudge.lessons }] : prev));
          setBubble({ id: nudge.id, text: nudge.text, lessons: nudge.lessons });
          return;
        }
        case "regression":
          if (tipsOn) setBubble({ id: `local-${id}`, text: format(t.regression, { before: event.before, now: event.now, total: event.total }), lessons: [] });
          return;
        case "allPassed":
          setBubble(null);
          setCheer({ id, size: "big", title: t.praise.allPassed, text: t.praise.submitHint, pending: true });
          // The helper's own words about this work replace the general text when they arrive
          void event.praise.then((text) => setCheer((c) => (c?.id === id ? { ...c, text: text ?? c.text, pending: false } : c)));
          return;
        case "progress":
          // A warning that checks broke is out of date once they pass again
          setBubble((b) => (b?.id.startsWith("local-") ? null : b));
          setCheer({ id, size: "small", title: "", text: format(pickFrom(t.praise.progress), { passed: event.passed, total: event.total }) });
          return;
        case "errorFixed":
          setCheer({ id, size: "small", title: "", text: pickFrom(t.praise.errorFixed) });
      }
    },
    [loaded, tipsOn, t],
  );
  useCoach({ assignmentId: onTaskPage, tipsOn, pathname, onEvent });

  const openChat = () => {
    setBubble(null);
    setOpen(true);
    if (!loaded) void load();
  };

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || sending) return;
    setError(null);
    setSending(true);
    setInput("");
    const tempId = `temp-${++sentCount.current}`;
    setMessages((prev) => [
      ...prev,
      { id: tempId, role: "STUDENT", kind: "CHAT", text: question, lessons: [] },
      { id: `${tempId}-answer`, role: "ASSISTANT", kind: "CHAT", text: "", lessons: [], pending: true },
    ]);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, page: pathname, live: liveWorkFor(pathname) }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        answer?: { id: string; text: string; lessons: LessonLink[] };
        left?: number;
        error?: string;
      };
      if (!response.ok || !data.answer) {
        const key = data.error === "limit" || data.error === "off" ? data.error : data.error === "busy" ? "busy" : "generic";
        setError(t.errors[key]);
        setMessages((prev) => prev.filter((m) => m.id !== `${tempId}-answer`));
        if (data.error !== "limit") setInput(question);
        return;
      }
      const answer = data.answer;
      setMessages((prev) =>
        prev.map((m) => (m.id === `${tempId}-answer` ? { id: answer.id, role: "ASSISTANT", kind: "CHAT", text: answer.text, lessons: answer.lessons } : m)),
      );
      if (typeof data.left === "number") setLeft(data.left);
    } catch {
      setError(t.errors.generic);
      setMessages((prev) => prev.filter((m) => m.id !== `${tempId}-answer`));
      setInput(question);
    } finally {
      setSending(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void send(input);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send(input);
    }
  };

  const side = "right-4";

  return (
    <div className="print:hidden">
      {cheer && <Celebration cheer={cheer} name={t.name} closeLabel={t.dismiss} onClose={closeCheer} />}

      {bubble && !open && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-[calc(6rem+var(--tabbar,0px))] z-40 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-primary/30 bg-surface p-4 shadow-xl ${side}`}
        >
          <div className="mb-1.5 flex items-center gap-2">
            <CodicMascot size={26} className="shrink-0" />
            <p className="flex-1 text-xs font-extrabold uppercase tracking-wide text-primary">
              {t.tipLabel}
            </p>
            <button type="button" onClick={() => setBubble(null)} className="btn btn-ghost -m-1 p-1" aria-label={t.dismiss} title={t.dismiss}>
              <X size={16} />
            </button>
          </div>
          <Text text={bubble.text} />
          <LessonLinks lessons={bubble.lessons} label={t.lessonLink} />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" onClick={openChat} className="btn btn-primary px-3 py-1.5 text-xs">
              {t.reply}
            </button>
            <button type="button" onClick={toggleTips} className="btn btn-ghost px-2 py-1.5 text-xs text-muted">
              {t.muteTips}
            </button>
          </div>
        </div>
      )}

      {open && (
        <section
          role="dialog"
          aria-label={t.name}
          className={`fixed bottom-[calc(6rem+var(--tabbar,0px))] z-50 flex h-[min(36rem,calc(100dvh-7.5rem))] w-[min(25rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl ${side}`}
        >
          <header className="flex items-center gap-2 border-b border-border px-4 py-3">
            <CodicMascot size={38} className="shrink-0" />
            <div className="min-w-0 flex-1">
              <h2 className="truncate font-extrabold leading-tight">{t.name}</h2>
              {left !== null && <p className="text-xs text-muted">{format(t.left, { count: left })}</p>}
            </div>
            <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost p-1.5" aria-label={t.close} title={t.close}>
              <X size={18} />
            </button>
          </header>

          {onTaskPage && (
            <label className="flex cursor-pointer items-center gap-2 border-b border-border bg-background px-4 py-2 text-xs font-semibold text-muted">
              <input type="checkbox" checked={tipsOn} onChange={toggleTips} className="accent-primary" />
              {t.tips}
            </label>
          )}

          <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {!loaded ? (
              <p className="flex items-center gap-2 text-sm text-muted">
                <Loader2 size={16} className="animate-spin" />
              </p>
            ) : messages.length === 0 ? (
              <div className="space-y-3">
                <div className="rounded-2xl rounded-tl-sm bg-background px-3.5 py-2.5">
                  <Text text={format(t.greeting, { name: firstName })} />
                </div>
                <div className="flex flex-col items-start gap-1.5">
                  {t.examples.map((example) => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => void send(example)}
                      className="rounded-full border border-border px-3 py-1.5 text-left text-xs font-semibold hover:border-primary hover:text-primary"
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((message) =>
                message.role === "STUDENT" ? (
                  <div key={message.id} className="ml-8 rounded-2xl rounded-tr-sm bg-primary px-3.5 py-2.5 text-white">
                    <p className="whitespace-pre-wrap break-words text-sm">{message.text}</p>
                  </div>
                ) : (
                  <div key={message.id} className="mr-6 rounded-2xl rounded-tl-sm bg-background px-3.5 py-2.5">
                    {message.kind === "NUDGE" && (
                      <p className="mb-1 flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wide text-primary">
                        <CodicMascot size={16} />
                        {t.tipLabel}
                      </p>
                    )}
                    {message.pending ? (
                      <p className="flex items-center gap-2 text-sm text-muted">
                        <Loader2 size={14} className="animate-spin" />
                        {t.thinking}
                      </p>
                    ) : (
                      <>
                        <Text text={message.text} />
                        <LessonLinks lessons={message.lessons} label={t.lessonLink} />
                      </>
                    )}
                  </div>
                ),
              )
            )}
          </div>

          {error && (
            <p role="alert" className="border-t border-border bg-danger-soft px-4 py-2 text-xs font-semibold text-danger">
              {error}
            </p>
          )}

          <form onSubmit={submit} className="border-t border-border p-3">
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                id="assistant-question"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                rows={1}
                maxLength={2000}
                placeholder={t.placeholder}
                aria-label={t.placeholder}
                className="input max-h-32 min-h-10 flex-1 resize-none py-2 text-sm"
              />
              <button type="submit" disabled={sending || !input.trim()} className="btn btn-primary size-10 shrink-0 p-0" aria-label={t.send} title={t.send}>
                {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
              </button>
            </div>
            <p className="mt-2 text-[11px] text-muted">{t.note}</p>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => (open ? setOpen(false) : openChat())}
        aria-label={open ? t.close : t.open}
        aria-expanded={open}
        title={t.name}
        className={`codic-float fixed bottom-[calc(0.75rem+var(--tabbar,0px))] z-40 rounded-2xl drop-shadow-[0_6px_14px_rgba(20,27,45,0.35)] transition hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${side}`}
      >
        <CodicMascot size={64} />
        {open && (
          <span className="absolute -right-1 -top-1 grid size-6 place-items-center rounded-full border-2 border-surface bg-foreground text-background">
            <X size={14} strokeWidth={3} />
          </span>
        )}
        {bubble && !open && <span className="absolute -right-0.5 top-1 size-4 rounded-full border-2 border-surface bg-accent" />}
      </button>
    </div>
  );
}
