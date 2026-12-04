"use client";

import { ClipboardList, Loader2, Video } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { type LessonKey, useStudentCall } from "./StudentCall";

/**
 * The lesson page's card: waits for the room to open, joins, shows the waiting room and errors. The call
 * itself is in StudentCallProvider, so it goes on when the student opens a task.
 */
export function StudentLessonEntry({
  lessonKey,
  helloText,
  earlyText,
  fallbackUrl,
  assignmentsHref,
}: {
  lessonKey: LessonKey;
  helloText: string;
  earlyText: string;
  fallbackUrl: string | null;
  /** In the cabinet: where the student does tasks during the call */
  assignmentsHref?: string;
}) {
  const { t, phase, status, devicesError, watch, join, leave } = useStudentCall();
  const id = "lessonId" in lessonKey ? lessonKey.lessonId : lessonKey.token;
  const isLesson = "lessonId" in lessonKey;

  useEffect(() => watch(isLesson ? { lessonId: id } : { token: id }), [watch, id, isLesson]);

  return (
    <div className="card mx-auto w-full max-w-md space-y-4 text-center">
      <h1 className="text-2xl font-extrabold">{t.studentTitle}</h1>
      <p>{helloText}</p>
      {phase === null && <Loader2 className="mx-auto animate-spin text-muted" />}
      {phase === "early" && <p className="text-muted">{earlyText}</p>}
      {phase === "over" && <p className="font-bold">{t.studentOver}</p>}
      {phase === "cancelled" && <p className="font-bold text-danger">{t.studentCancelled}</p>}

      {phase === "open" && status === "idle" && (
        <>
          <p className="text-sm text-muted">{t.studentJoinHint}</p>
          <button type="button" className="btn btn-primary w-full" onClick={() => void join()}>
            <Video size={18} />
            {t.studentJoin}
          </button>
        </>
      )}
      {status === "joining" && <Loader2 className="mx-auto animate-spin text-primary" />}
      {status === "lobby" && (
        <>
          <p className="flex items-center justify-center gap-2 font-bold">
            <Loader2 size={18} className="animate-spin text-primary" />
            {t.studentLobby}
          </p>
          <button type="button" className="btn border border-border bg-surface w-full text-sm" onClick={() => void leave()}>
            {t.leave}
          </button>
        </>
      )}
      {(status === "denied" || status === "full" || status === "error" || status === "left") && phase === "open" && (
        <>
          <p className="text-danger">{status === "denied" ? t.studentDenied : status === "full" ? t.studentFull : t.roomError}</p>
          <button
            type="button"
            className="btn btn-primary w-full"
            onClick={async () => {
              await leave();
              await join();
            }}
          >
            {t.tryAgain}
          </button>
        </>
      )}
      {status === "joined" && assignmentsHref && (
        <>
          <p className="text-sm text-muted">{t.inCallHint}</p>
          <Link href={assignmentsHref} className="btn btn-primary w-full">
            <ClipboardList size={18} />
            {t.toAssignments}
          </Link>
        </>
      )}
      {devicesError && <p className="text-sm text-danger">{t.devicesError}</p>}
      {fallbackUrl && phase === "open" && (
        <a href={fallbackUrl} target="_blank" rel="noreferrer" className="block text-sm text-primary underline">
          {t.fallbackLink}
        </a>
      )}
    </div>
  );
}
