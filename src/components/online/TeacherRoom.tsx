"use client";

import { ArrowLeft, Circle, Code2, Loader2, Mic, MicOff, MonitorUp, MonitorX, PhoneOff, SkipForward, Square, Video, VideoOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { format } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { createCall, type Call, type CallStatus, type Guest, type JoinInfo, type Network, type Peer } from "@/lib/online/call";
import { canRecordMp4, SegmentRecorder } from "@/lib/online/recorder";
import { purgeOldStorage, uploadQueue, type UploadState } from "@/lib/online/uploads";
import { canShareScreen, clock, getCameraAndMic, getMic, getScreen, postJson, presentTracks, RemoteAudio, VideoTile } from "./media";
import { MeetButton } from "./MeetButton";
import { StudentWorkPanel } from "./StudentWorkPanel";

type T = Dictionary["online"];

type Props = {
  // The whole dictionary: the student-work panel runs code in the same result frame as the rest of the site
  dict: Dictionary;
  lesson: {
    id: string;
    studentName: string;
    whenText: string;
    opensText: string;
    topic: string;
    meetUrl: string | null;
    meetWindow: { opensAt: string; closesAt: string };
    meetOpensText: string;
  };
  teacherName: string;
  autoJoin: boolean;
  /**
   * meet: the lesson itself is in Google Meet (another tab); this page records, shows the student's work and
   * ends the lesson. daily: the video is here too (call, waiting room).
   */
  video: "meet" | "daily";
};

type LessonState = {
  phase: "early" | "open" | "over" | "cancelled";
  recording: boolean;
  relay: boolean;
  next: { id: string; name: string; startsAt: string; waiting: boolean } | null;
};

/** Video bitrate of the recording (screen + voice). Chosen by the readability test, see docs/operations.md */
const SCREEN_BITRATE = 1_000_000;
const POLL_MS = 10_000;

type Segment = { id: string; number: number; startedAt: number; recorder: SegmentRecorder };

const api = (body: Record<string, unknown>) => postJson<Record<string, unknown>>("/api/online/teacher", body);
const timeOf = (iso: string) => new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tashkent" }).format(new Date(iso));

export function TeacherRoom({ dict, lesson, teacherName, autoJoin, video }: Props) {
  const t: T = dict.online;
  const meet = video === "meet";
  const router = useRouter();
  const [state, setState] = useState<LessonState | null>(null);
  const [status, setStatus] = useState<CallStatus | "idle">("idle");
  const [peer, setPeer] = useState<Peer | null>(null);
  const [waiting, setWaiting] = useState<Guest[]>([]);
  const [network, setNetwork] = useState<Network>("good");
  const [mic, setMic] = useState<MediaStreamTrack | null>(null);
  const [camera, setCamera] = useState<MediaStreamTrack | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [screen, setScreen] = useState<MediaStream | null>(null);
  const [devicesError, setDevicesError] = useState(false);
  const [canRecord, setCanRecord] = useState<boolean | null>(null);
  const [segment, setSegment] = useState<Omit<Segment, "recorder"> | null>(null);
  const [busy, setBusy] = useState(false);
  const [needScreen, setNeedScreen] = useState(false);
  const [includeStudent, setIncludeStudent] = useState(false);
  const [topic, setTopic] = useState(lesson.topic);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [workOpen, setWorkOpen] = useState(false);
  const [uploads, setUploads] = useState<UploadState[]>([]);
  const [ended, setEnded] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const callRef = useRef<Call | null>(null);
  const segmentRef = useRef<Segment | null>(null);
  const peerRef = useRef<Peer | null>(null);
  const includeRef = useRef(false);
  const screenRef = useRef<MediaStream | null>(null);
  const mediaRef = useRef<MediaStreamTrack[]>([]);
  const joinedRef = useRef(false);

  // The server's view: phase, recording flag, the next lesson and whether its student waits
  const poll = useCallback(async () => {
    const data = await postJson<LessonState>("/api/online/teacher", { action: "state", lessonId: lesson.id }).catch(() => null);
    if (data) setState(data);
  }, [lesson.id]);

  useEffect(() => {
    // The first poll is a subscription to the server: setState arrives later, from the response
    const first = setTimeout(poll, 0);
    const timer = setInterval(poll, POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [poll]);

  useEffect(() => {
    const queue = uploadQueue();
    const off = queue.subscribe(setUploads);
    // Parts of earlier versions waited in IndexedDB: nothing of a recording may stay on this computer
    void purgeOldStorage();
    void canRecordMp4().then(setCanRecord);
    return off;
  }, []);

  // The recording clock, once a second
  useEffect(() => {
    if (!segment) return;
    const timer = setInterval(() => setElapsed((performance.now() - segment.startedAt) / 1000), 1000);
    return () => {
      clearInterval(timer);
      setElapsed(0);
    };
  }, [segment]);

  // Parts live only in this tab's memory: closing it during a recording or before every part is in Telegram
  // loses them, so ask first
  useEffect(() => {
    const guard = (e: BeforeUnloadEvent) => {
      if (segmentRef.current || uploadQueue().pending() > 0) e.preventDefault();
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, []);

  const stopRecording = useCallback(async () => {
    const current = segmentRef.current;
    if (!current) return;
    segmentRef.current = null;
    setSegment(null);
    callRef.current?.send({ type: "rec", on: false });
    const partsTotal = await current.recorder.stop();
    await api({ action: "segment-stop", lessonId: lesson.id, segmentId: current.id, partsTotal }).catch(() => {});
  }, [lesson.id]);

  const stopScreen = useCallback(async () => {
    const stream = screenRef.current;
    if (!stream) return;
    if (segmentRef.current) await stopRecording();
    screenRef.current = null;
    setScreen(null);
    await callRef.current?.setScreen(null);
    stream.getTracks().forEach((track) => track.stop());
  }, [stopRecording]);

  const shareScreen = useCallback(async () => {
    try {
      const stream = await getScreen();
      screenRef.current = stream;
      setScreen(stream);
      // Chrome's own "Stop sharing" button: stop the recording too, it records this screen
      stream.getVideoTracks()[0]?.addEventListener("ended", () => void stopScreen());
      await callRef.current?.setScreen(stream);
      return stream;
    } catch {
      return null;
    }
  }, [stopScreen]);

  const startRecording = useCallback(
    async (stream: MediaStream | null) => {
      const track = stream?.getVideoTracks()[0];
      if (!track || segmentRef.current) return;
      setRecordError(null);
      setNeedScreen(false);
      setBusy(true);
      try {
        // In a Meet lesson there is no call here: the recording's microphone is taken now (Meet keeps its own)
        if (meet && !mediaRef.current.some((tr) => tr.kind === "audio")) {
          const voice = await getMic();
          if (!voice) setDevicesError(true);
          mediaRef.current = presentTracks(voice);
          setMic(voice);
        }
        await api({ action: "topic", lessonId: lesson.id, topic });
        const { segmentId, number } = (await api({ action: "segment-start", lessonId: lesson.id })) as { segmentId: string; number: number };
        const recorder = new SegmentRecorder({
          screen: track,
          mic: mediaRef.current.find((t) => t.kind === "audio") ?? null,
          studentAudio: peerRef.current?.audio ?? null,
          includeStudent: includeRef.current,
          videoBitrate: SCREEN_BITRATE,
          onPart: (part) =>
            void uploadQueue().add({
              key: `${lesson.id}-${String(number).padStart(3, "0")}-${String(part.number).padStart(3, "0")}`,
              lessonId: lesson.id,
              segmentId,
              segmentNumber: number,
              ...part,
            }),
          onError: (error) => {
            setRecordError(error instanceof Error ? error.message : String(error));
            void stopRecording();
          },
        });
        await recorder.start();
        const current = { id: segmentId, number, startedAt: performance.now(), recorder };
        segmentRef.current = current;
        setSegment({ id: segmentId, number, startedAt: current.startedAt });
        callRef.current?.send({ type: "rec", on: true });
      } catch (error) {
        setRecordError(error instanceof Error ? error.message : String(error));
      } finally {
        setBusy(false);
      }
    },
    [lesson.id, topic, stopRecording, meet],
  );

  const onRecordClick = () => {
    if (segmentRef.current) return void stopRecording();
    if (!screenRef.current) return setNeedScreen(true);
    void startRecording(screenRef.current);
  };

  const join = useCallback(async () => {
    if (joinedRef.current) return;
    joinedRef.current = true;
    setStatus("joining");
    const media = await getCameraAndMic();
    if (!media.mic) setDevicesError(true);
    mediaRef.current = presentTracks(media.mic, media.camera);
    setMic(media.mic);
    setCamera(media.camera);
    try {
      const { join: info } = await postJson<{ join: JoinInfo }>("/api/online/teacher", { action: "join", lessonId: lesson.id });
      const call = await createCall(info, { role: "teacher", name: teacherName, mic: media.mic, camera: media.camera });
      callRef.current = call;
      call.on("status", setStatus);
      call.on("waiting", setWaiting);
      call.on("network", setNetwork);
      call.on("peer", (p) => {
        const before = peerRef.current;
        peerRef.current = p;
        setPeer(p);
        if (p?.audio !== before?.audio) segmentRef.current?.recorder.setStudentAudio(p?.audio ?? null);
        // Someone who comes in during a recording sees the indicator at once
        if (p && !before) call.send({ type: "rec", on: Boolean(segmentRef.current) });
      });
      await call.join();
    } catch {
      setStatus("error");
      joinedRef.current = false;
    }
  }, [lesson.id, teacherName]);

  useEffect(() => {
    if (!meet && autoJoin && state?.phase === "open" && !joinedRef.current) {
      const timer = setTimeout(join, 0);
      return () => clearTimeout(timer);
    }
  }, [meet, autoJoin, state?.phase, join]);

  const hangUp = useCallback(async () => {
    await callRef.current?.leave();
    callRef.current = null;
    screenRef.current?.getTracks().forEach((track) => track.stop());
    mediaRef.current.forEach((track) => track.stop());
    screenRef.current = null;
    peerRef.current = null;
    setScreen(null);
    setPeer(null);
    setWaiting([]);
  }, []);

  // Leaving the page any way (link, back button): the recording is finished and handed to the upload
  // queue, which lives on outside this page; the call is closed
  useEffect(
    () => () => {
      const current = segmentRef.current;
      if (current) {
        segmentRef.current = null;
        void current.recorder
          .stop()
          .then((partsTotal) => api({ action: "segment-stop", lessonId: lesson.id, segmentId: current.id, partsTotal }))
          .catch(() => {});
      }
      void callRef.current?.leave();
      screenRef.current?.getTracks().forEach((track) => track.stop());
      mediaRef.current.forEach((track) => track.stop());
    },
    [lesson.id],
  );

  const endLesson = async (nextId?: string) => {
    if (!nextId && !window.confirm(t.endConfirm)) return;
    setBusy(true);
    await stopRecording();
    await api({ action: "end", lessonId: lesson.id }).catch(() => {});
    await hangUp();
    setBusy(false);
    if (nextId) router.push(`/admin/online/${nextId}/room?auto=1`);
    else setEnded(true);
  };

  const toggleMic = () => {
    callRef.current?.setMic(!micOn);
    setMicOn(!micOn);
  };
  const toggleCam = () => {
    callRef.current?.setCamera(!camOn);
    setCamOn(!camOn);
  };
  const toggleIncludeStudent = (on: boolean) => {
    includeRef.current = on;
    setIncludeStudent(on);
    segmentRef.current?.recorder.setIncludeStudent(on);
  };

  const inCall = status === "joined";
  // The lesson is on: in the call (Daily), or simply its time (Meet: the call is in another tab)
  const live = meet ? state?.phase === "open" && !ended : inCall;
  const main = peer?.screen ?? peer?.video ?? null;
  const recordDisabled = busy || canRecord === false || state?.relay === false;
  const pending = uploads.filter((u) => u.status !== "sent").length;
  // Recomputed on every queue change (the uploads state): bytes still only in this tab
  const unsent = uploadQueue().unsent();
  // Next to the student's work the video column is narrow: small tiles, buttons without words
  const tile = workOpen ? "h-16 w-24" : "h-28 w-40";
  const label = workOpen ? "sr-only" : "";

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0b0f17] text-white lg:flex-row">
      <RemoteAudio track={peer?.audio ?? null} />

      {/* Stage: with the student's work open, a narrow video column next to it */}
      <div className={`relative flex min-h-0 flex-col ${workOpen ? "h-[40vh] shrink-0 lg:h-auto lg:w-[min(34%,440px)]" : "flex-1"}`}>
        <div className="relative min-h-0 flex-1">
          {meet ? (
            <div className="absolute inset-0 grid place-items-center p-6 text-center">
              <div className="max-w-sm space-y-3">
                <p className="text-white/80">{ended || state?.phase === "over" ? t.lessonEnded : t.meetStage}</p>
                {!ended && <MeetButton href={lesson.meetUrl} {...lesson.meetWindow} label={t.studentJoin} waiting={lesson.meetOpensText} />}
                {!lesson.meetUrl && <p className="text-amber-300">{t.noMeetLinkHint}</p>}
              </div>
            </div>
          ) : main ? (
            <VideoTile track={main} fit={peer?.screen ? "contain" : "cover"} className="absolute inset-0 h-full w-full" />
          ) : (
            <div className="absolute inset-0 grid place-items-center p-6 text-center text-white/70">
              {ended ? t.lessonEnded : inCall ? (peer ? peer.name : t.noOneYet) : null}
            </div>
          )}
          {peer?.screen && peer.video && (
            <VideoTile track={peer.video} className={`absolute left-3 top-3 rounded-xl border border-white/20 ${tile}`} />
          )}
          {(inCall || (meet && screen)) && (
            <div className="absolute bottom-3 right-3 flex gap-2">
              {screen && (
                <VideoTile track={screen.getVideoTracks()[0] ?? null} fit="contain" className={`rounded-xl border border-white/20 bg-black ${tile}`} />
              )}
              {camera && camOn && <VideoTile track={camera} mirror className={`rounded-xl border border-white/20 ${tile}`} />}
            </div>
          )}
          {segment && (
            <div className="absolute left-1/2 top-3 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-red-600 px-4 py-1.5 text-sm font-bold">
              <Circle size={10} className="animate-pulse fill-white" />
              {format(t.recordingNow, { n: segment.number, time: clock(elapsed) })}
            </div>
          )}
          {inCall && network !== "good" && (
            <div className="absolute left-4 bottom-4 rounded-lg bg-amber-500/90 px-3 py-1 text-sm font-bold text-black">
              {network === "bad" ? t.networkBad : t.networkLow}
            </div>
          )}
        </div>

        {live && (
          <div className="flex flex-wrap items-center justify-center gap-2 border-t border-white/10 p-3">
            {/* With Meet, the microphone and camera are Meet's own */}
            {!meet && (
              <>
                <button type="button" onClick={toggleMic} className={`btn ${micOn ? "bg-white/10" : "bg-red-600"}`} disabled={!mic} title={t.mic}>
                  {micOn ? <Mic size={18} /> : <MicOff size={18} />}
                  <span className={label}>{t.mic}</span>
                </button>
                <button type="button" onClick={toggleCam} className={`btn ${camOn ? "bg-white/10" : "bg-red-600"}`} disabled={!camera} title={t.camera}>
                  {camOn ? <Video size={18} /> : <VideoOff size={18} />}
                  <span className={label}>{t.camera}</span>
                </button>
              </>
            )}
            {canShareScreen() && (
              <button
                type="button"
                onClick={() => void (screen ? stopScreen() : shareScreen())}
                className={`btn ${screen ? "bg-primary" : "bg-white/10"}`}
                title={screen ? t.stopScreen : t.shareScreen}
              >
                {screen ? <MonitorX size={18} /> : <MonitorUp size={18} />}
                <span className={label}>{screen ? t.stopScreen : t.shareScreen}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onRecordClick}
              disabled={recordDisabled}
              className={`btn ${segment ? "bg-red-600" : "bg-white/10"}`}
              title={segment ? t.stopRecording : t.startRecording}
            >
              {segment ? <Square size={16} className="fill-white" /> : <Circle size={16} className="fill-red-500 text-red-500" />}
              <span className={label}>{segment ? t.stopRecording : t.startRecording}</span>
            </button>
            <button
              type="button"
              onClick={() => setWorkOpen(!workOpen)}
              className={`btn ${workOpen ? "bg-primary" : "bg-white/10"}`}
              title={workOpen ? t.closeWork : t.openWork}
            >
              <Code2 size={18} />
              <span className={label}>{workOpen ? t.closeWork : t.openWork}</span>
            </button>
          </div>
        )}
      </div>

      {live && workOpen && (
        <section className="min-h-0 min-w-0 flex-1 border-white/10 lg:border-l">
          <StudentWorkPanel lessonId={lesson.id} dict={dict} />
        </section>
      )}

      {/* Panel */}
      <aside
        className={`flex max-h-[45vh] w-full shrink-0 flex-col gap-4 overflow-y-auto border-white/10 bg-white/5 p-4 text-sm lg:max-h-none lg:border-l ${
          workOpen ? "hidden lg:flex lg:w-72" : "lg:w-96"
        }`}
      >
        <div>
          <Link href="/admin/online" className="inline-flex items-center gap-1 text-white/60 hover:text-white">
            <ArrowLeft size={16} />
            {t.back}
          </Link>
          <h1 className="mt-2 text-lg font-extrabold">{format(t.lessonWith, { name: lesson.studentName })}</h1>
          <p className="text-white/60">{lesson.whenText}</p>
        </div>

        {ended && <p className="font-bold">{t.lessonEnded}</p>}
        {!live && !ended && (
          <div className="space-y-2">
            {state?.phase === "early" && <p>{lesson.opensText}</p>}
            {state?.phase === "over" && <p>{t.lessonEnded}</p>}
            {state?.phase === "cancelled" && <p>{t.studentCancelled}</p>}
            {(status === "error" || status === "full") && <p className="text-red-400">{status === "full" ? t.roomFull : t.roomError}</p>}
            {!meet && state?.phase === "open" && (
              <button type="button" onClick={() => void join()} disabled={status === "joining"} className="btn btn-primary w-full">
                {status === "joining" && <Loader2 size={18} className="animate-spin" />}
                {status === "joining" ? t.joining : t.join}
              </button>
            )}
          </div>
        )}
        {devicesError && <p className="text-amber-300">{t.devicesError}</p>}

        {inCall && (
          <section className="space-y-2">
            <h2 className="font-extrabold">{t.waitingRoom}</h2>
            {waiting.length === 0 && !peer && <p className="text-white/60">{t.noOneYet}</p>}
            {waiting.map((guest) => (
              <div key={guest.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-400/15 p-2">
                <span className="flex-1 font-bold">{format(t.knocking, { name: guest.name })}</span>
                <button type="button" className="btn bg-green-600 text-sm" onClick={() => void callRef.current?.admit(guest.id)}>
                  {t.admit}
                </button>
                <button type="button" className="btn bg-white/10 text-sm" onClick={() => void callRef.current?.deny(guest.id)}>
                  {t.deny}
                </button>
              </div>
            ))}
          </section>
        )}

        {live && (
          <section className="space-y-2">
            <h2 className="font-extrabold">{t.recordTitle}</h2>
            <p className="text-white/60">{meet ? t.recordHintMeet : t.recordHint}</p>
            <label className="block">
              <span className="mb-1 block text-white/70">{t.topic}</span>
              <input
                value={topic}
                maxLength={200}
                onChange={(e) => setTopic(e.target.value)}
                onBlur={() => void api({ action: "topic", lessonId: lesson.id, topic }).catch(() => {})}
                className="input bg-white/10 text-white"
              />
            </label>
            {!meet && (
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={includeStudent} onChange={(e) => toggleIncludeStudent(e.target.checked)} />
                {t.includeStudent}
              </label>
            )}
            {canRecord === false && <p className="text-amber-300">{t.cannotRecord}</p>}
            {state?.relay === false && <p className="text-amber-300">{t.relayMissing}</p>}
            {needScreen && !screen && (
              <div className="space-y-2 rounded-xl bg-white/10 p-3">
                <p>{t.needScreen}</p>
                <button
                  type="button"
                  className="btn btn-primary w-full"
                  onClick={async () => {
                    const stream = await shareScreen();
                    if (stream) await startRecording(stream);
                  }}
                >
                  <MonitorUp size={18} />
                  {t.shareAndRecord}
                </button>
              </div>
            )}
            {recordError && <p className="text-red-400">{format(t.recordError, { error: recordError })}</p>}
          </section>
        )}

        {(uploads.length > 0 || segment) && (
          <section className="space-y-1">
            <h2 className="font-extrabold">{t.uploadsTitle}</h2>
            <p data-unsent={unsent.parts} className={unsent.parts > 0 ? "font-bold text-amber-300" : segment ? "text-white/80" : "text-green-400"}>
              {/* While recording, "all sent" would be untrue: the part being recorded is not sent yet */}
              {unsent.parts > 0 || segment
                ? format(t.unsentCount, { parts: unsent.parts, mb: (unsent.bytes / 1024 / 1024).toFixed(1) })
                : t.allSent}
            </p>
            {segment && <p className="text-white/60">{t.recordingPartNote}</p>}
            <ul className="space-y-1">
              {uploads.map((u) => (
                <li key={u.key} className="flex justify-between gap-2">
                  <span>{format(t.partLabel, { segment: u.segmentNumber, part: u.number })}</span>
                  <span className={u.status === "sent" ? "text-green-400" : u.status === "failed" ? "text-red-400" : "text-white/70"}>
                    {u.status === "sent"
                      ? t.uploadSent
                      : u.status === "failed"
                        ? t.uploadFailed
                        : u.status === "uploading"
                          ? format(t.uploadUploading, { percent: Math.round(u.progress * 100) })
                          : t.uploadWaiting}
                  </span>
                </li>
              ))}
            </ul>
            {uploads.some((u) => u.status === "failed") && (
              <button type="button" className="btn bg-white/10 text-sm" onClick={() => uploadQueue().retry()}>
                {t.retryNow}
              </button>
            )}
            {(pending > 0 || segment) && <p className="text-white/60">{t.keepOpen}</p>}
          </section>
        )}

        {state?.next && (
          <section className={`space-y-2 rounded-xl p-3 ${state.next.waiting ? "bg-green-600/20" : "bg-white/5"}`}>
            <p className="font-bold">{format(t.nextLesson, { name: state.next.name, time: timeOf(state.next.startsAt) })}</p>
            {state.next.waiting && <p>{format(t.nextWaiting, { name: state.next.name })}</p>}
            <button type="button" className="btn btn-primary w-full" disabled={busy} onClick={() => void endLesson(state.next!.id)}>
              <SkipForward size={18} />
              {t.goNext}
            </button>
          </section>
        )}

        {live && (
          <button type="button" className="btn bg-red-600" disabled={busy} onClick={() => void endLesson()}>
            <PhoneOff size={18} />
            {t.endLesson}
          </button>
        )}

        {!meet && lesson.meetUrl && (
          <a href={lesson.meetUrl} target="_blank" rel="noreferrer" className="text-white/60 underline">
            {t.fallbackLink}
          </a>
        )}
      </aside>
    </div>
  );
}
