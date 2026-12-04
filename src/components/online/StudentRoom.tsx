"use client";

import { Circle, Loader2, LogOut, Mic, MicOff, MonitorUp, MonitorX, Video, VideoOff } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { createCall, type Call, type CallStatus, type JoinInfo, type Network, type Peer } from "@/lib/online/call";
import { canShareScreen, getCameraAndMic, getScreen, postJson, presentTracks, RemoteAudio, VideoTile } from "./media";

type T = Dictionary["online"];

type Props = {
  t: T;
  token: string;
  helloText: string;
  earlyText: string;
  fallbackUrl: string | null;
};

type Phase = "early" | "open" | "over" | "cancelled";

const POLL_MS = 10_000;

export function StudentRoom({ t, token, helloText, earlyText, fallbackUrl }: Props) {
  const [phase, setPhase] = useState<Phase | null>(null);
  const [serverRecording, setServerRecording] = useState(false);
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

  const callRef = useRef<Call | null>(null);
  const mediaRef = useRef<MediaStreamTrack[]>([]);
  const screenRef = useRef<MediaStream | null>(null);

  // "I'm here" for the teacher, and the phase: the join button appears by itself 5 minutes before
  const poll = useCallback(async () => {
    const data = await postJson<{ phase: Phase; recording: boolean }>("/api/online/student", { token, action: "state" }).catch(() => null);
    if (!data) return;
    setPhase(data.phase);
    setServerRecording(data.recording);
  }, [token]);

  useEffect(() => {
    const first = setTimeout(poll, 0);
    const timer = setInterval(poll, POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [poll]);

  const hangUp = useCallback(async () => {
    await callRef.current?.leave();
    callRef.current = null;
    mediaRef.current.forEach((track) => track.stop());
    screenRef.current?.getTracks().forEach((track) => track.stop());
    screenRef.current = null;
    setScreen(null);
    setPeer(null);
  }, []);

  // The lesson's time is over: the room closes for the student too
  useEffect(() => {
    if ((phase === "over" || phase === "cancelled") && callRef.current) {
      const timer = setTimeout(() => void hangUp().then(() => setStatus("idle")), 0);
      return () => clearTimeout(timer);
    }
  }, [phase, hangUp]);

  useEffect(
    () => () => {
      void callRef.current?.leave();
      mediaRef.current.forEach((track) => track.stop());
      screenRef.current?.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  const join = async () => {
    setStatus("joining");
    if (mediaRef.current.length === 0) {
      const media = await getCameraAndMic();
      if (!media.mic) setDevicesError(true);
      mediaRef.current = presentTracks(media.mic, media.camera);
      setMic(media.mic);
      setCamera(media.camera);
    }
    try {
      const { join: info, name } = await postJson<{ join: JoinInfo; name: string }>("/api/online/student", { token, action: "join" });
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
      setStatus("error");
    }
  };

  const retry = async () => {
    await callRef.current?.leave();
    callRef.current = null;
    await join();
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
    stream.getVideoTracks()[0]?.addEventListener("ended", () => void toggleScreen());
    await callRef.current?.setScreen(stream);
  };

  const inCall = status === "joined";
  // The teacher's message is the freshest; the server flag covers joining in the middle of a recording
  const recording = inCall && (messageRecording ?? serverRecording);
  const main = peer?.screen ?? peer?.video ?? null;

  if (!inCall) {
    return (
      <main className="grid min-h-dvh place-items-center bg-background p-4">
        <div className="card w-full max-w-md space-y-4 text-center">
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
            <p className="flex items-center justify-center gap-2 font-bold">
              <Loader2 size={18} className="animate-spin text-primary" />
              {t.studentLobby}
            </p>
          )}
          {(status === "denied" || status === "full" || status === "error" || status === "left") && phase === "open" && (
            <>
              <p className="text-danger">{status === "denied" ? t.studentDenied : status === "full" ? t.studentFull : t.roomError}</p>
              <button type="button" className="btn btn-primary w-full" onClick={() => void retry()}>
                {t.tryAgain}
              </button>
            </>
          )}
          {devicesError && <p className="text-sm text-danger">{t.devicesError}</p>}
          {fallbackUrl && phase === "open" && (
            <a href={fallbackUrl} target="_blank" rel="noreferrer" className="block text-sm text-primary underline">
              {t.fallbackLink}
            </a>
          )}
        </div>
      </main>
    );
  }

  return (
    <div className="fixed inset-0 flex flex-col bg-[#0b0f17] text-white">
      <RemoteAudio track={peer?.audio ?? null} />
      <div className="relative min-h-0 flex-1">
        {main ? (
          <VideoTile track={main} fit={peer?.screen ? "contain" : "cover"} className="absolute inset-0 h-full w-full" />
        ) : (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-white/70">{peer ? peer.name : t.teacherNotHere}</div>
        )}
        {peer?.screen && peer.video && <VideoTile track={peer.video} className="absolute left-3 top-3 h-24 w-32 rounded-xl border border-white/20" />}
        {camera && camOn && (
          <VideoTile track={camera} mirror className="absolute bottom-3 right-3 h-24 w-32 rounded-xl border border-white/20 sm:h-28 sm:w-40" />
        )}
        {recording && (
          <div className="absolute left-1/2 top-3 flex -translate-x-1/2 items-center gap-2 rounded-full bg-red-600 px-4 py-1.5 text-sm font-bold">
            <Circle size={10} className="animate-pulse fill-white" />
            {t.recordingBadge}
          </div>
        )}
        {network !== "good" && (
          <div className="absolute bottom-3 left-3 rounded-lg bg-amber-500/90 px-3 py-1 text-sm font-bold text-black">
            {network === "bad" ? t.networkBad : t.networkLow}
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2 border-t border-white/10 p-3">
        <button
          type="button"
          disabled={!mic}
          onClick={() => {
            callRef.current?.setMic(!micOn);
            setMicOn(!micOn);
          }}
          className={`btn ${micOn ? "bg-white/10" : "bg-red-600"}`}
          aria-label={t.mic}
        >
          {micOn ? <Mic size={18} /> : <MicOff size={18} />}
          <span className="hidden sm:inline">{t.mic}</span>
        </button>
        <button
          type="button"
          disabled={!camera}
          onClick={() => {
            callRef.current?.setCamera(!camOn);
            setCamOn(!camOn);
          }}
          className={`btn ${camOn ? "bg-white/10" : "bg-red-600"}`}
          aria-label={t.camera}
        >
          {camOn ? <Video size={18} /> : <VideoOff size={18} />}
          <span className="hidden sm:inline">{t.camera}</span>
        </button>
        {canShareScreen() && (
          <button type="button" onClick={() => void toggleScreen()} className={`btn ${screen ? "bg-primary" : "bg-white/10"}`}>
            {screen ? <MonitorX size={18} /> : <MonitorUp size={18} />}
            <span className="hidden sm:inline">{screen ? t.stopScreen : t.shareScreen}</span>
          </button>
        )}
        <button type="button" onClick={() => void hangUp().then(() => setStatus("idle"))} className="btn bg-red-600">
          <LogOut size={18} />
          {t.leave}
        </button>
      </div>
    </div>
  );
}
