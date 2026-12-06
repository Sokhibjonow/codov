"use client";

import { ClipboardList, Loader2, Video } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { MeetButton } from "./MeetButton";
import { type LessonKey, useStudentCall } from "./StudentCall";

/**
 * The lesson page's card. Google Meet (default): the way into Meet once it opens and, in the cabinet, the way
 * to the tasks. Daily: waits for the room to open, joins, shows the waiting room and errors; the call itself
 * is in StudentCallProvider, so it goes on when the student opens a task.
 */
export function StudentLessonEntry({
  lessonKey,
  helloText,
  earlyText,
  meetUrl,
  meetWindow,
  assignmentsHref,
}: {
  lessonKey: LessonKey;
  helloText: string;
  earlyText: string;
  /** The slot's Meet link: the lesson itself (Meet mode) or the spare room (Daily). Null on the secret link: there
   * it comes from the server while the room is open (liveMeetUrl). */
  meetUrl: string | null;
  meetWindow: { opensAt: string; closesAt: string };
  /** In the cabinet: where the student does tasks during the lesson */
  assignmentsHref?: string;
}) {
  const { t, video, phase, liveMeetUrl, status, devicesError, watch, join, leave } = useStudentCall();
  const meet = meetUrl ?? liveMeetUrl;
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

      {video === "meet" && phase === "open" && (
        <>
          <p className="text-sm text-muted">{assignmentsHref ? t.studentMeetHint : t.studentMeetGuestHint}</p>
          {meet ? (
            <MeetButton href={meet} {...meetWindow} label={t.studentJoin} className="btn btn-primary w-full" />
          ) : (
            <p className="text-danger">{t.noMeetLinkHint}</p>
          )}
          {assignmentsHref && (
            <Link href={assignmentsHref} className="btn w-full border border-border bg-surface">
              <ClipboardList size={18} />
              {t.toAssignments}
            </Link>
          )}
        </>
      )}

      {video === "daily" && phase === "open" && status === "idle" && (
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
      {video === "daily" && meet && phase === "open" && (
        <a href={meet} target="_blank" rel="noreferrer" className="block text-sm text-primary underline">
          {t.fallbackLink}
        </a>
      )}
    </div>
  );
}
