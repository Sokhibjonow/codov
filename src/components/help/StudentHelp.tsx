"use client";

import { CheckCircle2, Hourglass, LifeBuoy, Loader2, MessageCircle, MessageCircleReply, Paperclip, Send } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useRealtime } from "@/components/realtime/RealtimeProvider";
import { Dialog } from "@/components/ui/Dialog";
import { format, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { formatRelative } from "@/lib/format";
import { HELP_MESSAGE_MAX, HELP_OPEN_MAX, HELP_TOPICS, type HelpCode, type HelpRequestDTO } from "@/lib/help";
import { askForHelp, closeOwnHelp, getHelpStatus, markHelpSeen } from "@/lib/help-actions";
import { pick } from "@/lib/learning-text";

type HelpTopic = (typeof HELP_TOPICS)[number];
export type HelpSnapshot = { code: HelpCode | null; testsPassed: number | null; testsTotal: number | null };

const POLL_MS = 20_000;

/** The student's question about one task: what is on screen, plus a quiet check for the answer while it waits. */
export function useTaskHelp(initial: HelpRequestDTO | null) {
  const [request, setRequest] = useState(initial);
  const [asking, setAsking] = useState(false);
  const waitingId = request?.status === "OPEN" ? request.id : null;

  useEffect(() => {
    if (!waitingId) return;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      const fresh = await getHelpStatus(waitingId);
      if (fresh && fresh.status !== "OPEN") setRequest(fresh);
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [waitingId]);

  // Where the live connection exists, the answer's notification brings it at once
  useRealtime((event) => {
    if (event.type !== "notification" || !waitingId) return;
    void getHelpStatus(waitingId).then((fresh) => fresh && fresh.status !== "OPEN" && setRequest(fresh));
  });

  return { request, setRequest, asking, setAsking };
}

export type TaskHelpState = ReturnType<typeof useTaskHelp>;

const scrollToHelp = () => document.getElementById("help")?.scrollIntoView({ behavior: "smooth", block: "center" });

/** Header button: opens the question form, or shows the question that is already there. */
export function HelpButton({ help, t }: { help: TaskHelpState; t: Dictionary }) {
  const { request } = help;
  const waiting = request?.status === "OPEN";
  const fresh = request?.status === "ANSWERED" && !request.seen;
  return (
    <button
      type="button"
      onClick={() => (waiting || fresh ? scrollToHelp() : help.setAsking(true))}
      className="btn btn-ghost relative px-2 py-2 text-sm"
      title={t.help.buttonTitle}
      aria-label={t.help.buttonTitle}
    >
      <LifeBuoy size={18} />
      <span className="hidden lg:inline">{t.help.button}</span>
      {(waiting || fresh) && (
        <span
          aria-hidden="true"
          className={`absolute right-1 top-1 size-2.5 rounded-full ring-2 ring-surface ${fresh ? "animate-pulse bg-success" : "bg-warning"}`}
        />
      )}
    </button>
  );
}

type HelpCardProps = {
  help: TaskHelpState;
  t: Dictionary;
  locale: Locale;
  assignmentId: string;
  /** "code" tasks send the files and the checks, "text" tasks send the answer */
  kind: "code" | "text";
  snapshot: () => HelpSnapshot;
};

/** In the task: the waiting question or the teacher's answer, and the form (a dialog). */
export function TaskHelpCard({ help, t, locale, assignmentId, kind, snapshot }: HelpCardProps) {
  const { request, setRequest } = help;
  const h = t.help;
  const [closing, setClosing] = useState(false);
  const fresh = request?.status === "ANSWERED" && !request.seen;

  // The answer counts as read once it has been on screen for a moment
  useEffect(() => {
    if (!fresh || !request) return;
    const timer = setTimeout(() => void markHelpSeen(request.id), 2000);
    return () => clearTimeout(timer);
  }, [fresh, request]);

  const dialog = (
    <AskDialog
      t={t}
      open={help.asking}
      onClose={() => help.setAsking(false)}
      assignmentId={assignmentId}
      kind={kind}
      snapshot={snapshot}
      initial={request?.status === "OPEN" ? request : null}
      onSent={(sent) => {
        setRequest(sent);
        help.setAsking(false);
        setTimeout(scrollToHelp, 50);
      }}
    />
  );

  if (request?.status === "OPEN") {
    return (
      <section id="help" className="scroll-mt-20 rounded-2xl border border-warning/40 bg-warning/10 p-4">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-warning/20 text-warning-strong">
            <Hourglass size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-extrabold">{h.waitingTitle}</p>
            <p className="text-sm text-muted">{h.waitingText}</p>
            <QuestionQuote t={t} locale={locale} request={request} />
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => help.setAsking(true)} className="btn btn-ghost border border-border px-3 py-1.5 text-sm">
                {h.update}
              </button>
              <button
                type="button"
                disabled={closing}
                onClick={async () => {
                  setClosing(true);
                  await closeOwnHelp(request.id);
                  setRequest(null);
                  setClosing(false);
                }}
                className="btn btn-ghost px-3 py-1.5 text-sm"
              >
                {closing ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                {h.solved}
              </button>
            </div>
          </div>
        </div>
        {dialog}
      </section>
    );
  }

  if (request?.status === "ANSWERED") {
    return (
      <section id="help" className={`scroll-mt-20 rounded-2xl border p-4 ${fresh ? "border-success/50 bg-success/10" : "border-border bg-surface"}`}>
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
            <MessageCircleReply size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 font-extrabold">
              {h.answerTitle}
              {request.answeredBy && <span className="font-semibold text-muted">· {request.answeredBy}</span>}
              {fresh && <span className="rounded-full bg-success px-2 py-0.5 text-xs font-bold text-on-color">{h.newAnswer}</span>}
            </p>
            <p className="mt-1 whitespace-pre-wrap">{request.answer}</p>
            <QuestionQuote t={t} locale={locale} request={request} />
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => help.setAsking(true)} className="btn btn-ghost border border-border px-3 py-1.5 text-sm">
                <LifeBuoy size={16} />
                {h.askAgain}
              </button>
              <Link href="/student/chat" className="btn btn-ghost px-3 py-1.5 text-sm">
                <MessageCircle size={16} />
                {h.continueChat}
              </Link>
            </div>
          </div>
        </div>
        {dialog}
      </section>
    );
  }

  // Nothing asked yet: a quiet invitation under the task
  return (
    <section id="help" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-dashed border-border px-4 py-3">
      <LifeBuoy size={18} className="shrink-0 text-primary" />
      <p className="min-w-0 flex-1 text-sm text-muted">{h.intro}</p>
      <button type="button" onClick={() => help.setAsking(true)} className="btn btn-ghost border border-border px-3 py-1.5 text-sm text-primary">
        {h.buttonTitle}
      </button>
      {dialog}
    </section>
  );
}

function QuestionQuote({ t, locale, request }: { t: Dictionary; locale: Locale; request: HelpRequestDTO }) {
  return (
    <p className="mt-2 border-l-2 border-border pl-3 text-sm text-muted">
      <span className="font-bold">{t.help.topics[request.topic]}</span>
      {request.message && <span className="whitespace-pre-wrap">: {request.message}</span>}
      <span className="block text-xs">{format(t.help.asked, { time: formatRelative(request.createdAt, locale) })}</span>
    </p>
  );
}

type AskDialogProps = {
  t: Dictionary;
  open: boolean;
  onClose: () => void;
  /** null: a general question from the home page */
  assignmentId: string | null;
  kind?: "code" | "text";
  snapshot?: () => HelpSnapshot;
  initial: HelpRequestDTO | null;
  onSent: (request: HelpRequestDTO) => void;
};

export function AskDialog({ t, open, onClose, assignmentId, kind, snapshot, initial, onSent }: AskDialogProps) {
  const h = t.help;
  return (
    <Dialog open={open} onClose={onClose} title={h.title} closeLabel={h.cancel}>
      <AskForm t={t} assignmentId={assignmentId} kind={kind} snapshot={snapshot} initial={initial} onSent={onSent} onCancel={onClose} />
    </Dialog>
  );
}

function AskForm({
  t,
  assignmentId,
  kind,
  snapshot,
  initial,
  onSent,
  onCancel,
}: Omit<AskDialogProps, "open" | "onClose"> & { onCancel: () => void }) {
  const h = t.help;
  const general = assignmentId === null;
  const topics = HELP_TOPICS.filter((topic) => !(topic === "TESTS" && (general || kind === "text")));
  const [topic, setTopic] = useState<HelpTopic>(initial?.topic ?? (general ? "OTHER" : "CODE"));
  const [message, setMessage] = useState(initial?.message ?? "");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Taken once when the form opens, so the note shows the numbers that will be sent
  const [shot] = useState(() => snapshot?.() ?? null);

  const attachNote = general
    ? null
    : kind === "text"
      ? h.attachText
      : shot?.testsTotal
        ? format(h.attachTests, { passed: shot.testsPassed ?? 0, total: shot.testsTotal })
        : h.attachCode;

  const send = async () => {
    if (general && !message.trim()) return setError(h.errorEmpty);
    setSending(true);
    setError(null);
    // The freshest code at the moment of sending
    const now = snapshot?.() ?? shot;
    const result = await askForHelp({
      assignmentId,
      topic,
      message,
      code: now?.code ?? null,
      testsPassed: now?.testsPassed ?? null,
      testsTotal: now?.testsTotal ?? null,
    }).catch(() => null);
    setSending(false);
    if (result?.ok) return onSent(result.request);
    setError(result?.ok === false && result.error === "tooMany" ? format(h.errorTooMany, { n: HELP_OPEN_MAX }) : h.errorGeneric);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{general ? h.introGeneral : h.intro}</p>
      <fieldset>
        <legend className="mb-2 text-sm font-bold">{h.topicLabel}</legend>
        <div className="flex flex-wrap gap-2">
          {topics.map((value) => (
            <label
              key={value}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm font-bold transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-primary/20 ${
                topic === value ? "border-primary bg-primary-soft text-primary" : "border-border text-muted hover:border-primary/50"
              }`}
            >
              <input type="radio" name="topic" value={value} checked={topic === value} onChange={() => setTopic(value)} className="sr-only" />
              {h.topics[value]}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block">
        <span className="mb-2 block text-sm font-bold">{h.messageLabel}</span>
        <textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={HELP_MESSAGE_MAX}
          rows={4}
          autoFocus
          placeholder={h.messagePlaceholder}
          className="input resize-y"
        />
      </label>
      {attachNote && (
        <p className="flex items-center gap-2 text-xs font-semibold text-muted">
          <Paperclip size={14} className="shrink-0" />
          {attachNote}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="btn btn-ghost">
          {h.cancel}
        </button>
        <button type="button" onClick={send} disabled={sending} className="btn btn-primary">
          {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
          {initial ? h.update : h.send}
        </button>
      </div>
    </div>
  );
}

type HomeItem = HelpRequestDTO & { assignment: { id: string; titleUz: string; titleRu: string } | null };

/** Student home: their questions to the teacher, the answers, and a way to ask something in general. */
export function StudentHomeHelp({ t, locale, items }: { t: Dictionary; locale: Locale; items: HomeItem[] }) {
  const h = t.help;
  const router = useRouter();
  const [asking, setAsking] = useState(false);

  // General answers are read right here
  useEffect(() => {
    const unseen = items.filter((i) => !i.assignment && i.status === "ANSWERED" && !i.seen);
    if (unseen.length === 0) return;
    const timer = setTimeout(() => unseen.forEach((i) => void markHelpSeen(i.id)), 2000);
    return () => clearTimeout(timer);
  }, [items]);

  return (
    <section id="help" className="card scroll-mt-20">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-extrabold">
          <LifeBuoy size={20} className="text-primary" />
          {h.homeTitle}
        </h2>
        <button type="button" onClick={() => setAsking(true)} className="btn btn-ghost shrink-0 whitespace-nowrap px-2 py-1 text-sm text-primary">
          {h.homeAsk}
        </button>
      </div>
      {items.length === 0 ? (
        <p className="py-2 text-sm text-muted">{h.homeEmpty}</p>
      ) : (
        <ul className="-mx-2 space-y-1">
          {items.map((item) => {
            const answered = item.status === "ANSWERED";
            const fresh = answered && !item.seen;
            const body = (
              <>
                <span className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full ${answered ? "bg-success/10 text-success" : "bg-warning/15 text-warning-strong"}`}>
                  {answered ? <MessageCircleReply size={16} /> : <Hourglass size={16} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate font-bold">{item.assignment ? pick(locale, item.assignment.titleUz, item.assignment.titleRu) : h.general}</span>
                    {fresh && <span className="shrink-0 rounded-full bg-success px-2 py-0.5 text-xs font-bold text-on-color">{h.newAnswer}</span>}
                  </span>
                  {answered ? (
                    <span className={`mt-0.5 block whitespace-pre-wrap text-sm ${item.assignment ? "line-clamp-2" : ""}`}>{item.answer}</span>
                  ) : (
                    <span className="mt-0.5 line-clamp-1 block text-sm text-muted">
                      {h.topics[item.topic]}
                      {item.message && `: ${item.message}`}
                    </span>
                  )}
                  <span className="mt-0.5 block text-xs text-muted">
                    {answered ? h.statusANSWERED : h.statusOPEN} · {formatRelative(item.answeredAt ?? item.createdAt, locale)}
                  </span>
                </span>
              </>
            );
            return (
              <li key={item.id}>
                {item.assignment ? (
                  <Link href={`/student/assignments/${item.assignment.id}#help`} className="flex gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-background">
                    {body}
                  </Link>
                ) : (
                  <div className="flex gap-3 rounded-xl px-2 py-2.5">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <AskDialog
        t={t}
        open={asking}
        onClose={() => setAsking(false)}
        assignmentId={null}
        initial={null}
        onSent={() => {
          setAsking(false);
          router.refresh();
        }}
      />
    </section>
  );
}
