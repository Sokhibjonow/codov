"use client";

import { Circle, GripHorizontal, LogOut, Maximize2, Mic, MicOff, Minimize2, MonitorUp, MonitorX, Video, VideoOff } from "lucide-react";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { createCall, type Call, type CallStatus, type JoinInfo, type Network, type Peer } from "@/lib/online/call";
import { canShareScreen, getCameraAndMic, getScreen, postJson, presentTracks, RemoteAudio, VideoTile } from "./media";
import { MeetButton } from "./MeetButton";

// The student's side of an online lesson. The call lives in this provider, which sits in the student's
// cabinet layout (src/app/student/layout.tsx): it survives moving between the lesson, a task and the editor,
// and shows the video in a floating window over whatever page is open. The lesson page (StudentLessonEntry)
// only asks the provider to watch a lesson and to join it.
// A student without an account (secret link /onlayn/<token>) gets the same provider in "full" mode: no cabinet
// around it, so the call takes the whole screen.
// With Google Meet (the default, `video="meet"`) there is no call here: the lesson is in Meet's own tab. The
// provider then only follows the student's current lesson (`current`, from the layout): while it is on, the
// page the student has open is reported (the teacher's "Открыть работу ученика") and a small badge with the
// Meet button and the recording indicator stays on every cabinet page.

type T = Dictionary["online"];
export type Phase = "early" | "open" | "over" | "cancelled";
export type LessonKey = { lessonId: string } | { token: string };
/** The student's lesson of today (Meet mode): its way in and when it is open */
export type CurrentLesson = { lessonId: string; meetUrl: string | null; opensAt: string; closesAt: string };

const POLL_MS = 10_000;

type CallState = {
  t: T;
  video: "meet" | "daily";
  phase: Phase | null;
  /** Secret link: the Meet link, sent by the server only while the room is open */
  liveMeetUrl: string | null;
  status: CallStatus | "idle";
  devicesError: boolean;
  /** The lesson page is open: poll its phase (and say "I'm here" to the teacher) */
  watch: (key: LessonKey) => () => void;
  join: () => Promise<void>;
  leave: () => Promise<void>;
};

const CallContext = createContext<CallState | null>(null);

export function useStudentCall() {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error("useStudentCall outside StudentCallProvider");
  return ctx;
}

const keyId = (key: LessonKey | null) => (key ? ("lessonId" in key ? `l:${key.lessonId}` : `t:${key.token}`) : "");

export function StudentCallProvider({
  t,
  mode = "float",
  video = "daily",
  current = null,
  children,
}: {
  t: T;
  mode?: "float" | "full";
  video?: "meet" | "daily";
  current?: CurrentLesson | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [key, setKey] = useState<LessonKey | null>(null);
  const [phase, setPhase] = useState<Phase | null>(null);
  const [serverRecording, setServerRecording] = useState(false);
  const [liveMeetUrl, setLiveMeetUrl] = useState<string | null>(null);
  const [messageRecording, setMessageRecording] = useState<boolean | null>(null);
  const [status, setStatus] = useState<CallStatus | "idle">("idle");
  const [peer, setPeer] = useState<Peer | null>(null);
  const [network, setNetwork] = useState<Network>("good");
  const [mic, setMic] = useState<MediaStreamTrack | null>(null);
  const [camera, setCamera] = useState<MediaStreamTrack | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [screen, setScreen] = useState<MediaStream | null>(null);
  const [devicesError, setDevicesError] = useState(false);

  const keyRef = useRef<LessonKey | null>(null);
  const callRef = useRef<Call | null>(null);
  const mediaRef = useRef<MediaStreamTrack[]>([]);
  const screenRef = useRef<MediaStream | null>(null);
  const pathRef = useRef(pathname);
  const watchingRef = useRef(false);
  // Meet: the current lesson while it is on (5 minutes before the start … 15 minutes after the end)
  const [currentOn, setCurrentOn] = useState(false);
  const autoKeyRef = useRef<LessonKey | null>(null);

  useEffect(() => {
    if (video !== "meet" || !current) return;
    const opens = Date.parse(current.opensAt);
    const closes = Date.parse(current.closesAt);
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const now = Date.now();
      const on = now >= opens && now <= closes;
      autoKeyRef.current = on ? { lessonId: current.lessonId } : null;
      setCurrentOn(on);
      const next = now < opens ? opens - now : on ? closes - now : null;
      if (next !== null) timer = setTimeout(tick, Math.min(next + 500, 60_000));
    };
    timer = setTimeout(tick, 0);
    return () => clearTimeout(timer);
  }, [video, current]);

  const poll = useCallback(async () => {
    const lesson = keyRef.current ?? autoKeyRef.current;
    if (!lesson) return;
    const data = await postJson<{ phase: Phase; recording: boolean; meetUrl?: string | null }>("/api/online/student", {
      ...lesson,
      action: "state",
      path: pathRef.current,
    }).catch(() => null);
    if (!data || (keyRef.current ?? autoKeyRef.current) !== lesson) return;
    setPhase(data.phase);
    setServerRecording(data.recording);
    setLiveMeetUrl(data.meetUrl ?? null);
  }, []);

  // While a lesson is watched, the call is on or (Meet) the current lesson is on: every 10 s, and at once on
  // moving to another page (the teacher's "Открыть работу ученика" follows the student to the task they opened)
  const active = keyId(key) || (currentOn && current ? `l:${current.lessonId}` : "");
  useEffect(() => {
    if (!active) return;
    const first = setTimeout(poll, 0);
    const timer = setInterval(poll, POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [active, poll]);

  useEffect(() => {
    pathRef.current = pathname;
    if (!callRef.current && !(video === "meet" && autoKeyRef.current)) return;
    const timer = setTimeout(poll, 300);
    return () => clearTimeout(timer);
  }, [pathname, poll, video]);

  const stopMedia = () => {
    mediaRef.current.forEach((track) => track.stop());
    mediaRef.current = [];
    screenRef.current?.getTracks().forEach((track) => track.stop());
    screenRef.current = null;
  };

  const leave = useCallback(async () => {
    const call = callRef.current;
    callRef.current = null;
    await call?.leave();
    stopMedia();
    setScreen(null);
    setPeer(null);
    setMic(null);
    setCamera(null);
    setMessageRecording(null);
    setStatus("idle");
    // Nobody looks at the lesson any more: stop asking the server
    if (!watchingRef.current) {
      keyRef.current = null;
      setKey(null);
    }
  }, []);

  const watch = useCallback((next: LessonKey) => {
    watchingRef.current = true;
    if (keyId(keyRef.current) !== keyId(next)) {
      keyRef.current = next;
      setKey(next);
      setPhase(null);
    }
    return () => {
      watchingRef.current = false;
      if (!callRef.current) {
        keyRef.current = null;
        setKey(null);
      }
    };
  }, []);

  // The lesson's time is over: the call ends for the student too
  useEffect(() => {
    if ((phase === "over" || phase === "cancelled") && callRef.current) {
      const timer = setTimeout(() => void leave(), 0);
      return () => clearTimeout(timer);
    }
  }, [phase, leave]);

  // Leaving the cabinet altogether (sign-out, closing the tab): hang up
  useEffect(
    () => () => {
      void callRef.current?.leave();
      stopMedia();
    },
    [],
  );

  const join = useCallback(async () => {
    const current = keyRef.current;
    if (!current || callRef.current) return;
    setStatus("joining");
    if (mediaRef.current.length === 0) {
      const media = await getCameraAndMic();
      setDevicesError(!media.mic);
      mediaRef.current = presentTracks(media.mic, media.camera);
      setMic(media.mic);
      setCamera(media.camera);
      setMicOn(true);
      setCamOn(true);
    }
    try {
      const { join: info, name } = await postJson<{ join: JoinInfo; name: string }>("/api/online/student", { ...current, action: "join" });
      const call = await createCall(info, {
        role: "student",
        name,
        mic: mediaRef.current.find((tr) => tr.kind === "audio") ?? null,
        camera: mediaRef.current.find((tr) => tr.kind === "video") ?? null,
      });
      callRef.current = call;
      call.on("status", setStatus);
      call.on("peer", setPeer);
      call.on("network", setNetwork);
      call.on("message", (m) => m.type === "rec" && setMessageRecording(m.on));
      await call.join();
    } catch {
      await callRef.current?.leave();
      callRef.current = null;
      setStatus("error");
    }
  }, []);

  const toggleMic = () => {
    callRef.current?.setMic(!micOn);
    setMicOn(!micOn);
  };
  const toggleCam = () => {
    callRef.current?.setCamera(!camOn);
    setCamOn(!camOn);
  };
  const toggleScreen = async () => {
    if (screenRef.current) {
      screenRef.current.getTracks().forEach((track) => track.stop());
      screenRef.current = null;
      setScreen(null);
      await callRef.current?.setScreen(null);
      return;
    }
    const stream = await getScreen().catch(() => null);
    if (!stream) return;
    screenRef.current = stream;
    setScreen(stream);
    stream.getVideoTracks()[0]?.addEventListener("ended", () => {
      if (screenRef.current !== stream) return;
      screenRef.current = null;
      setScreen(null);
      void callRef.current?.setScreen(null);
    });
    await callRef.current?.setScreen(stream);
  };

  const inCall = status === "joined";
  // The teacher's message is the freshest; the server flag covers joining in the middle of a recording
  const recording = inCall && (messageRecording ?? serverRecording);
  const view: CallView = {
    t,
    peer,
    camera: camOn ? camera : null,
    screen,
    recording,
    network,
    micOn,
    camOn,
    hasMic: Boolean(mic),
    hasCamera: Boolean(camera),
    toggleMic,
    toggleCam,
    toggleScreen,
    leave,
  };

  return (
    <CallContext.Provider value={{ t, video, phase, liveMeetUrl, status, devicesError, watch, join, leave }}>
      {children}
      {video === "meet" && currentOn && current && mode === "float" && !pathname.startsWith("/student/online") && (
        <MeetBadge t={t} current={current} recording={phase === "open" && serverRecording} />
      )}
      {inCall && <RemoteAudio track={peer?.audio ?? null} />}
      {inCall && (mode === "full" ? <FullCall {...view} /> : <FloatingCall {...view} />)}
    </CallContext.Provider>
  );
}

type CallView = {
  t: T;
  peer: Peer | null;
  camera: MediaStreamTrack | null;
  screen: MediaStream | null;
  recording: boolean;
  network: Network;
  micOn: boolean;
  camOn: boolean;
  hasMic: boolean;
  hasCamera: boolean;
  toggleMic: () => void;
  toggleCam: () => void;
  toggleScreen: () => Promise<void>;
  leave: () => Promise<void>;
};

function Controls({ v, compact }: { v: CallView; compact?: boolean }) {
  const { t } = v;
  const button = `btn ${compact ? "px-2.5 py-2" : ""}`;
  return (
    <div className={`flex flex-wrap items-center justify-center ${compact ? "gap-1.5 p-2" : "gap-2 border-t border-white/10 p-3"}`}>
      <button type="button" disabled={!v.hasMic} onClick={v.toggleMic} className={`${button} ${v.micOn ? "bg-white/10" : "bg-red-600"}`} aria-label={t.mic} title={t.mic}>
        {v.micOn ? <Mic size={18} /> : <MicOff size={18} />}
        {!compact && <span className="hidden sm:inline">{t.mic}</span>}
      </button>
      <button type="button" disabled={!v.hasCamera} onClick={v.toggleCam} className={`${button} ${v.camOn ? "bg-white/10" : "bg-red-600"}`} aria-label={t.camera} title={t.camera}>
        {v.camOn ? <Video size={18} /> : <VideoOff size={18} />}
        {!compact && <span className="hidden sm:inline">{t.camera}</span>}
      </button>
      {canShareScreen() && (
        <button
          type="button"
          onClick={() => void v.toggleScreen()}
          className={`${button} ${v.screen ? "bg-primary" : "bg-white/10"}`}
          aria-label={v.screen ? t.stopScreen : t.shareScreen}
          title={v.screen ? t.stopScreen : t.shareScreen}
        >
          {v.screen ? <MonitorX size={18} /> : <MonitorUp size={18} />}
          {!compact && <span className="hidden sm:inline">{v.screen ? t.stopScreen : t.shareScreen}</span>}
        </button>
      )}
      <button type="button" onClick={() => void v.leave()} className={`${button} bg-red-600`} aria-label={t.leave} title={t.leave}>
        <LogOut size={18} />
        {!compact && t.leave}
      </button>
    </div>
  );
}

function Stage({ v, small }: { v: CallView; small?: boolean }) {
  const { t, peer } = v;
  const main = peer?.screen ?? peer?.video ?? null;
  const tile = small ? "h-14 w-20 rounded-lg" : "h-24 w-32 rounded-xl sm:h-28 sm:w-40";
  return (
    <>
      {main ? (
        <VideoTile track={main} fit={peer?.screen ? "contain" : "cover"} className="absolute inset-0 h-full w-full" />
      ) : (
        <div className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-white/70">{peer ? peer.name : t.teacherNotHere}</div>
      )}
      {peer?.screen && peer.video && <VideoTile track={peer.video} className={`absolute left-2 top-2 border border-white/20 ${tile}`} />}
      {v.camera && <VideoTile track={v.camera} mirror className={`absolute bottom-2 right-2 border border-white/20 ${tile}`} />}
      {v.recording && (
        <div className="absolute left-1/2 top-2 flex max-w-[90%] -translate-x-1/2 items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-xs font-bold">
          <Circle size={8} className="shrink-0 animate-pulse fill-white" />
          <span className="truncate">{t.recordingBadge}</span>
        </div>
      )}
      {v.network !== "good" && (
        <div className="absolute bottom-2 left-2 rounded-lg bg-amber-500/90 px-2 py-0.5 text-xs font-bold text-black">
          {v.network === "bad" ? t.networkBad : t.networkLow}
        </div>
      )}
    </>
  );
}

function FullCall(v: CallView) {
  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-[#0b0f17] text-white">
      <div className="relative min-h-0 flex-1">
        <Stage v={v} />
      </div>
      <Controls v={v} />
    </div>
  );
}

type Box = { right: number; bottom: number; large: boolean };
const BOX_KEY = "codov-call-box";
const MARGIN = 12;
// Above the assistant's button and the phone tab bar
const DEFAULT_BOX: Box = { right: 16, bottom: 88, large: false };
const widthOf = (large: boolean) => (large ? Math.min(560, Math.round(window.innerWidth * 0.45)) : Math.min(320, window.innerWidth - 2 * MARGIN));

function readBox(): Box {
  try {
    const saved = JSON.parse(sessionStorage.getItem(BOX_KEY) ?? "null") as Box | null;
    if (saved && typeof saved.right === "number" && typeof saved.bottom === "number") return { ...DEFAULT_BOX, ...saved };
  } catch {}
  return DEFAULT_BOX;
}

/** The call over the cabinet: a small window that can be dragged by its top bar and made bigger */
function FloatingCall(v: CallView) {
  const { t } = v;
  // Mounted only on the client, after joining: sessionStorage is there
  const [box, setBox] = useState<Box>(readBox);
  const drag = useRef<{ x: number; y: number; right: number; bottom: number } | null>(null);

  const place = useCallback((next: Box) => {
    // Width from the size; height: 16:10 video + top bar + buttons
    const w = widthOf(next.large);
    const h = Math.round(w * 0.625) + 84;
    const clamped = {
      ...next,
      right: Math.max(MARGIN, Math.min(next.right, window.innerWidth - w - MARGIN)),
      bottom: Math.max(MARGIN, Math.min(next.bottom, window.innerHeight - h - MARGIN)),
    };
    setBox(clamped);
    sessionStorage.setItem(BOX_KEY, JSON.stringify(clamped));
  }, []);

  // A smaller window (or a phone turned) keeps the call on screen
  useEffect(() => {
    const keep = () => place(readBox());
    window.addEventListener("resize", keep);
    return () => window.removeEventListener("resize", keep);
  }, [place]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, right: box.right, bottom: box.bottom };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start) return;
    place({ ...box, right: start.right - (e.clientX - start.x), bottom: start.bottom - (e.clientY - start.y) });
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  const width = widthOf(box.large);
  return (
    <div
      role="region"
      aria-label={t.studentTitle}
      className="fixed z-[70] overflow-hidden rounded-2xl border border-white/15 bg-[#0b0f17] text-white shadow-2xl"
      style={{ right: box.right, bottom: box.bottom, width }}
    >
      <div
        className="flex cursor-grab touch-none select-none items-center gap-2 bg-white/5 px-2 py-1 text-xs active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <GripHorizontal size={16} className="shrink-0 text-white/50" />
        <span className="min-w-0 flex-1 truncate font-bold">{v.peer?.name ?? t.studentTitle}</span>
        {v.recording && <Circle size={10} className="shrink-0 animate-pulse fill-red-500 text-red-500" aria-label={t.recordingBadge} />}
        <button
          type="button"
          className="rounded-md p-1 hover:bg-white/10"
          onClick={() => place({ ...box, large: !box.large })}
          aria-label={box.large ? t.callSmaller : t.callBigger}
          title={box.large ? t.callSmaller : t.callBigger}
        >
          {box.large ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </button>
      </div>
      <div className="relative aspect-[16/10] bg-black">
        <Stage v={v} small={!box.large} />
      </div>
      <Controls v={v} compact />
    </div>
  );
}

/** Meet mode: while the lesson is on, on every cabinet page — the way back to Meet, and the recording indicator */
function MeetBadge({ t, current, recording }: { t: T; current: CurrentLesson; recording: boolean }) {
  return (
    <div
      role="status"
      className="fixed bottom-[88px] right-4 z-40 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-2xl border border-border bg-surface px-3 py-2 shadow-xl"
    >
      <span className="flex min-w-0 items-center gap-2 text-sm font-bold">
        <Circle size={10} className={recording ? "shrink-0 animate-pulse fill-red-600 text-red-600" : "shrink-0 fill-green-600 text-green-600"} />
        <span className="truncate">{recording ? t.recordingBadge : t.meetChip}</span>
      </span>
      <MeetButton href={current.meetUrl} opensAt={current.opensAt} closesAt={current.closesAt} label={t.studentJoin} className="btn btn-primary shrink-0 text-sm" />
    </div>
  );
}
