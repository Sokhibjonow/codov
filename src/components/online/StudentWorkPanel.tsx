"use client";

import { Code2, FileText, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { CodeTabsEditor } from "@/components/code/CodeTabsEditor";
import { PreviewPane } from "@/components/code/PreviewPane";
import { format } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import type { StudentWork } from "@/lib/online/work";
import type { CodeFiles } from "@/lib/preview";
import { postJson } from "./media";

const POLL_MS = 4_000;
const timeOf = (iso: string) =>
  new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Tashkent" }).format(new Date(iso));

/**
 * "Открыть работу ученика": the task the student has open in their cabinet, its code as the editor autosaves
 * it (read only) and the page it makes, run here in the same isolated frame as everywhere on the site.
 */
export function StudentWorkPanel({ lessonId, dict }: { lessonId: string; dict: Dictionary }) {
  const t = dict.online;
  const [work, setWork] = useState<StudentWork | null>(null);
  // Kept as long as nothing changed, so the result frame doesn't restart every few seconds
  const [code, setCode] = useState<CodeFiles | null>(null);

  useEffect(() => {
    let stopped = false;
    const load = async () => {
      const next = await postJson<StudentWork>("/api/online/teacher", { action: "work", lessonId }).catch(() => null);
      if (stopped || !next) return;
      setWork(next);
      if (next.page === "assignment") setCode((old) => (old && JSON.stringify(old) === JSON.stringify(next.code) ? old : next.code));
    };
    const first = setTimeout(load, 0);
    const timer = setInterval(load, POLL_MS);
    return () => {
      stopped = true;
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [lessonId]);

  if (!work) {
    return (
      <div className="grid h-full place-items-center">
        <Loader2 className="animate-spin text-white/60" />
      </div>
    );
  }
  if (work.page !== "assignment") {
    return <div className="grid h-full place-items-center p-6 text-center text-white/70">{work.page === "away" ? t.workAway : t.workOther}</div>;
  }

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col bg-surface text-foreground">
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-3 py-2">
        <span className="flex min-w-0 flex-1 items-center gap-2 font-extrabold">
          {work.assignment.kind === "TEXT" ? <FileText size={16} className="shrink-0 text-primary" /> : <Code2 size={16} className="shrink-0 text-primary" />}
          <span className="truncate">{work.assignment.title}</span>
        </span>
        <span className="text-xs text-muted">{work.savedAt ? format(t.workSaved, { time: timeOf(work.savedAt) }) : t.workStarter}</span>
      </div>
      {work.assignment.kind === "TEXT" ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <p className="mb-2 text-xs font-bold uppercase text-muted">{t.workAnswer}</p>
          <p className="whitespace-pre-wrap break-words">{work.answer}</p>
        </div>
      ) : (
        <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 grid-rows-2">
          <section className="flex min-h-0 min-w-0 flex-col">
            <CodeTabsEditor code={code ?? work.code} readOnly className="min-h-0 flex-1" />
          </section>
          <section className="flex min-h-0 min-w-0 flex-col border-t border-border">
            <PreviewPane code={code ?? work.code} t={dict} className="min-h-0 flex-1" />
          </section>
        </div>
      )}
    </div>
  );
}
